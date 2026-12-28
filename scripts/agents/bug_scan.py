"""Nightly bug scan with Haiku (billed to API credits).

Only looks at code that changed in the last 24 hours (cheap), asks Haiku for
high-confidence bugs, and files each one in Linear with the `agent-found` label.
Nothing gets built automatically: you decide which ones get `agent:ready`.
"""

import json
import subprocess

import agentlib as al

MAX_DIFF_CHARS = 60_000   # keeps prompts well under Haiku's 100k-token price tier
MAX_FINDINGS = 5
EXCLUDE = [":!*.lock", ":!package-lock.json", ":!*.min.js", ":!*.svg", ":!*.png", ":!*.jpg"]

SYSTEM = f"""You are a careful code reviewer looking for real bugs in a diff from a small
fullstack web app. Report only issues you are confident are actual bugs or security problems:
crashes, wrong logic, unhandled errors, injection, leaked secrets, broken auth checks.
Do NOT report style, naming, formatting, missing comments, or "consider refactoring".

Return ONLY a JSON array (no prose), at most {MAX_FINDINGS} items, each:
{{"title": "short imperative title", "file": "path", "severity": "high|medium|low",
  "explanation": "what is wrong and why", "suggested_fix": "brief fix"}}
Keep "explanation" and "suggested_fix" to one or two sentences each.
Return [] if you find nothing you're confident about."""


def git(*args):
    return subprocess.run(["git", *args], capture_output=True, text=True, check=True).stdout.strip()


def recent_diff():
    commits = git("log", "--since=24 hours ago", "--format=%H").splitlines()
    if not commits:
        return ""
    oldest = commits[-1]
    try:
        base = git("rev-parse", f"{oldest}^")
    except subprocess.CalledProcessError:
        base = git("hash-object", "-t", "tree", "/dev/null")  # first commit in repo
    return git("diff", base, "HEAD", "--", ".", *EXCLUDE)


def parse_findings(text):
    start, end = text.find("["), text.rfind("]")
    if start == -1 or end == -1:
        print("No JSON array in model output (truncated?):\n", text)
        return []
    try:
        return json.loads(text[start : end + 1])[:MAX_FINDINGS]
    except json.JSONDecodeError:
        print("Could not parse model output:\n", text)
        return []


def footer(file):
    # The builder's GitHub App can't push workflow files, so it stops on these tickets.
    if ".github/" in file:
        return ("**Human-only: don't add `agent:ready`.** The builder can't change files in "
                "`.github/`. Verify this, then fix it by hand or in an interactive session.\n\n"
                "_Filed by the nightly Haiku bug scan._")
    return "_Filed by the nightly Haiku bug scan. Verify before adding `agent:ready`._"


def main():
    diff = recent_diff()
    if not diff:
        print("No commits in the last 24h. Skipping (no tokens spent).")
        return
    if len(diff) > MAX_DIFF_CHARS:
        diff = diff[:MAX_DIFF_CHARS] + "\n\n[diff truncated]"

    findings = parse_findings(al.ask_cheap_model(SYSTEM, diff, max_tokens=8000))
    if not findings:
        print("No findings.")
        return

    existing = {i["title"].strip().lower() for i in al.issues_with_label(al.AGENT_FOUND, first=50)}
    for f in findings:
        title = f"[{f.get('severity', '?')}] {f.get('title', 'Untitled finding')}"
        if title.strip().lower() in existing:
            print(f"Skipping duplicate: {title}")
            continue
        body = (
            f"**File:** `{f.get('file', 'unknown')}`\n\n"
            f"**What's wrong:** {f.get('explanation', '')}\n\n"
            f"**Suggested fix:** {f.get('suggested_fix', '')}\n\n"
            f"{footer(str(f.get('file', '')))}"
        )
        al.create_issue(title, body, labels=[al.AGENT_FOUND])
        print(f"Filed: {title}")


if __name__ == "__main__":
    main()
