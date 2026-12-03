#!/usr/bin/env python3
import json
import os
import subprocess
import sys


def main() -> None:
    try:
        payload = json.load(sys.stdin)
    except Exception:
        print(json.dumps({"decision": "allow"}))
        return

    if payload.get("continuationActive"):
        print(json.dumps({"decision": "allow"}))
        return

    reason = payload.get("terminationReason")
    if reason and reason != "NO_TOOL_CALL":
        print(json.dumps({"decision": "allow"}))
        return

    repo_root = payload.get("cwd") or os.path.dirname(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    )

    proc = subprocess.run(
        ["npm", "run", "check:quick"],
        cwd=repo_root,
        capture_output=True,
        text=True,
    )
    if proc.returncode == 0:
        print(json.dumps({"decision": "allow"}))
        return

    combined = (proc.stdout or "") + "\n" + (proc.stderr or "")
    combined = combined.strip()[-4000:]
    print(
        json.dumps(
            {
                "decision": "continue",
                "reason": (
                    f"npm run check:quick failed (exit {proc.returncode}). "
                    f"Please fix the failures:\n{combined}"
                ),
            }
        )
    )


if __name__ == "__main__":
    main()
