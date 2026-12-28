"""Haiku triage (billed to API credits).

Finds Linear tickets labeled `needs-spec`, asks Haiku to turn the rough note into a
clear spec, posts it as a comment, and swaps the label to `spec-drafted`.
You read the spec, edit the ticket if needed, then add `agent:ready`.
"""

import agentlib as al

MAX_PER_RUN = 5

SYSTEM = """You turn rough ticket notes for a small fullstack web app (a ski blog called
first-chair, with /client and /server folders) into clear, buildable specs for a coding agent.

The coding agent works alone and can't ask questions. It also has these limits:
- It can't change `.github/workflows/` or add or change dependencies.
- There is no test framework yet, so never require automated tests. Ask for the build and
  lint checks plus an explanation of how the behavior was verified.
- It has no database, so it can't run the API, migrations, or seeds.

Reply in Markdown with exactly these sections:
## Ready to build?
"Yes", or "No" plus one sentence on why. Say "No" if the work needs something the agent can't
do, if acceptance criteria conflict with each other or with Out of scope, or if any open
question would change what gets built.
## Goal
One or two sentences.
## Scope
Bullets of what to change. Name likely files/areas if obvious, otherwise say "unknown".
## Out of scope
Bullets.
## Acceptance criteria
Checkbox bullets a reviewer can verify.
## Open questions
Anything ambiguous. Write "None" if nothing.

Keep it short. Do not invent requirements the note doesn't imply; put guesses under Open questions."""


def main():
    issues = al.issues_with_label(al.NEEDS_SPEC, first=MAX_PER_RUN)
    if not issues:
        print("No needs-spec tickets.")
        return
    for issue in issues:
        note = f"Title: {issue['title']}\n\nNotes:\n{issue.get('description') or '(none)'}"
        spec = al.ask_cheap_model(SYSTEM, note, max_tokens=2500)
        al.comment(issue["id"], "**Draft spec (Haiku)** — review, edit, then add `agent:ready`.\n\n" + spec)
        al.remove_label(issue["id"], al.NEEDS_SPEC)
        al.add_label(issue["id"], al.SPEC_DRAFTED)
        print(f"Drafted spec for {issue['identifier']}")


if __name__ == "__main__":
    main()
