#!/usr/bin/env python3
import json
import os
import re
import sys

ENV_SHELL_WRITE_RE = re.compile(
    r"(?:>>?\s*|(?:tee|cp|mv|rm|touch|truncate|sed\s+-i|perl\s+-i)\b[^\n;]*?\s+)"
    r"(?:['\"]?)(?:\./|[^\s'\"]*/)?\.env(?:['\"]?)(?:\s|$|[;|&])"
)


def is_env_path(path: str) -> bool:
    if not path:
        return False
    normalized = path.replace("\\", "/").rstrip("/")
    return normalized == ".env" or normalized.endswith("/.env")


def main() -> None:
    try:
        payload = json.load(sys.stdin)
    except Exception:
        print(json.dumps({"decision": "ask"}))
        return

    tool_call = payload.get("toolCall") or {}
    name = tool_call.get("name", "")
    args = tool_call.get("args") or {}

    if name in ("write_file", "edit_file"):
        path = str(args.get("Path", ""))
        if is_env_path(path):
            print(
                json.dumps(
                    {
                        "decision": "deny",
                        "reason": "Editing .env is blocked by project hook.",
                    }
                )
            )
            return

    if name == "run_command":
        cmd = str(args.get("CommandLine", ""))
        if ENV_SHELL_WRITE_RE.search(cmd):
            print(
                json.dumps(
                    {
                        "decision": "deny",
                        "reason": "Modifying .env via shell command is blocked by project hook.",
                    }
                )
            )
            return

    print(json.dumps({"decision": "ask"}))


if __name__ == "__main__":
    main()
