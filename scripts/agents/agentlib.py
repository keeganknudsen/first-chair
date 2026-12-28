"""Small helpers shared by the agent workflows.

- Linear GraphQL calls (find tickets by label, swap labels, comment, create issues)
- One cheap Anthropic API call (Haiku) for the jobs billed to your API credits

Stdlib only, so the workflows don't need a pip install step.

CLI (used by the workflows):
  python3 scripts/agents/agentlib.py teams            # one-time: print team + label IDs
  python3 scripts/agents/agentlib.py claim            # builder: grab next agent:ready ticket
  python3 scripts/agents/agentlib.py release <id> [reason]  # builder: mark a failed run
"""

import json
import os
import secrets
import sys
import urllib.request

LINEAR_API = "https://api.linear.app/graphql"
ANTHROPIC_API = "https://api.anthropic.com/v1/messages"
CHEAP_MODEL = os.environ.get("CHEAP_MODEL", "claude-haiku-5-5")

# Label names used across the pipeline. Create these in Linear first.
READY = "agent:ready"        # you add this when a ticket is ready to build
WORKING = "agent:working"    # builder adds this while it works
FAILED = "agent:failed"      # builder adds this if the run fails
NEEDS_SPEC = "needs-spec"    # you add this to rough tickets for Haiku to tidy up
SPEC_DRAFTED = "spec-drafted"
AGENT_FOUND = "agent-found"  # nightly bug scan files issues with this label


# ---------- HTTP ----------

def _post(url, payload, headers):
    req = urllib.request.Request(
        url, data=json.dumps(payload).encode(), headers=headers, method="POST"
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        return json.load(resp)


# ---------- Linear ----------

def gql(query, variables=None):
    body = _post(
        LINEAR_API,
        {"query": query, "variables": variables or {}},
        {
            "Content-Type": "application/json",
            # Personal API keys go in the header as-is (no "Bearer").
            "Authorization": os.environ["LINEAR_API_KEY"],
        },
    )
    if body.get("errors"):
        raise RuntimeError(f"Linear API error: {body['errors']}")
    return body["data"]


def issues_with_label(label, first=5):
    q = """
    query($label: String!, $first: Int!) {
      issues(
        first: $first,
        orderBy: createdAt,
        filter: {
          labels: { name: { eq: $label } },
          state: { type: { nin: ["completed", "canceled"] } }
        }
      ) {
        nodes { id identifier title description url }
      }
    }"""
    return gql(q, {"label": label, "first": first})["issues"]["nodes"]


_label_cache = {}


def label_id(name):
    if name not in _label_cache:
        q = """query($name: String!) {
          issueLabels(filter: { name: { eq: $name } }) { nodes { id } }
        }"""
        nodes = gql(q, {"name": name})["issueLabels"]["nodes"]
        if not nodes:
            raise RuntimeError(f"Label '{name}' not found in Linear. Create it first.")
        _label_cache[name] = nodes[0]["id"]
    return _label_cache[name]


def add_label(issue_id, name):
    gql(
        "mutation($id: String!, $l: String!) { issueAddLabel(id: $id, labelId: $l) { success } }",
        {"id": issue_id, "l": label_id(name)},
    )


def remove_label(issue_id, name):
    gql(
        "mutation($id: String!, $l: String!) { issueRemoveLabel(id: $id, labelId: $l) { success } }",
        {"id": issue_id, "l": label_id(name)},
    )


def comment(issue_id, body):
    gql(
        "mutation($i: CommentCreateInput!) { commentCreate(input: $i) { success } }",
        {"i": {"issueId": issue_id, "body": body}},
    )


def create_issue(title, description, labels=()):
    gql(
        "mutation($i: IssueCreateInput!) { issueCreate(input: $i) { success issue { identifier url } } }",
        {
            "i": {
                "teamId": os.environ["LINEAR_TEAM_ID"],
                "title": title,
                "description": description,
                "labelIds": [label_id(n) for n in labels],
            }
        },
    )


# ---------- Anthropic (API credits) ----------

def ask_cheap_model(system, user, max_tokens=2000):
    body = _post(
        ANTHROPIC_API,
        {
            "model": CHEAP_MODEL,
            "max_tokens": max_tokens,
            "system": system,
            "messages": [{"role": "user", "content": user}],
        },
        {
            "x-api-key": os.environ["ANTHROPIC_API_KEY"],
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
        },
    )
    usage = body.get("usage", {})
    # Printed so you can see what each run costs in the Actions log.
    stop = body.get("stop_reason")
    blocks = [b.get("type") for b in body.get("content", [])]
    print(f"[usage] model={CHEAP_MODEL} input={usage.get('input_tokens')} output={usage.get('output_tokens')} stop={stop} blocks={blocks}")
    if stop == "max_tokens":
        print(f"WARNING: reply hit max_tokens={max_tokens} and was cut off. Raise max_tokens.")
    return "".join(b.get("text", "") for b in body["content"] if b.get("type") == "text")


# ---------- GitHub Actions output ----------

def set_output(name, value):
    path = os.environ.get("GITHUB_OUTPUT")
    if not path:
        print(f"{name}={value}")
        return
    delim = f"EOF_{secrets.token_hex(8)}"
    with open(path, "a") as f:
        f.write(f"{name}<<{delim}\n{value}\n{delim}\n")


# ---------- CLI ----------

def cmd_teams():
    data = gql("""{ teams { nodes { id key name } }
                   issueLabels(first: 100) { nodes { id name } } }""")
    print("Teams (put the id in the LINEAR_TEAM_ID secret):")
    for t in data["teams"]["nodes"]:
        print(f"  {t['key']:8} {t['name']:30} {t['id']}")
    print("\nLabels:")
    for l in data["issueLabels"]["nodes"]:
        print(f"  {l['name']:20} {l['id']}")


def cmd_claim():
    issues = issues_with_label(READY, first=1)
    if not issues:
        print("No agent:ready tickets. Nothing to do.")
        set_output("found", "false")
        return
    issue = issues[0]
    # Swap labels first so the next scheduled run doesn't grab the same ticket.
    remove_label(issue["id"], READY)
    add_label(issue["id"], WORKING)
    print(f"Claimed {issue['identifier']}: {issue['title']}")
    set_output("found", "true")
    set_output("id", issue["id"])
    set_output("identifier", issue["identifier"])
    set_output("title", issue["title"])
    set_output("url", issue["url"])
    set_output("description", issue.get("description") or "(no description)")


def agent_final_message(max_chars=4000):
    """The builder's last message, from the log file claude-code-action writes ("" if none)."""
    try:
        with open(os.environ.get("EXECUTION_FILE", "")) as f:
            messages = json.load(f)
        results = [m.get("result") for m in messages if m.get("type") == "result"]
        text = (results[-1] or "").strip() if results else ""
    except (OSError, ValueError, AttributeError, TypeError) as e:
        # Never let a missing or odd log stop the ticket from being marked failed.
        print(f"No agent message to post: {e}")
        return ""
    return text if len(text) <= max_chars else text[:max_chars] + "\n\n[cut off; see the run's Summary page]"


def cmd_release(issue_id, reason="The builder agent run failed."):
    run_url = os.environ.get("RUN_URL")
    link = f" Run: {run_url}" if run_url else ""
    message = agent_final_message()
    why = f"**The builder's final message:**\n\n{message}" if message else (
        "The run's Summary page may have the agent's explanation.")
    try:
        remove_label(issue_id, WORKING)
    finally:
        add_label(issue_id, FAILED)
        comment(issue_id, f"{reason}{link}\n\n{why}\n\n"
                          "Fix the ticket (or do it by hand), then re-add `agent:ready` to retry.")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    cmd = sys.argv[1]
    if cmd == "teams":
        cmd_teams()
    elif cmd == "claim":
        cmd_claim()
    elif cmd == "release":
        cmd_release(*sys.argv[2:4])
    else:
        sys.exit(f"Unknown command: {cmd}")
