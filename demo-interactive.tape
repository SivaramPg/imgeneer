# Records interactive mode for the README and docs. Run from the repository root:
#   npm run build && vhs demo-interactive.tape
# This makes one real image, which costs about $0.04. The site plays the mp4 from a bucket: see AGENTS.md.
Output assets/demo-interactive.gif
Output "/tmp/demo-interactive.mp4"

Set Shell bash
Set FontFamily "JetBrains Mono"
Set FontSize 20
Set Width 1040
Set Height 860
Set Padding 32
Set TypingSpeed 45ms
Set Theme { "name": "imgeneer", "background": "#073540", "foreground": "#fdecd2", "cursor": "#ffb07a", "selection": "#135260", "black": "#073540", "red": "#ff8f6b", "green": "#8fd9a8", "yellow": "#ffd479", "blue": "#8fd9e0", "magenta": "#ffb07a", "cyan": "#8fd9e0", "white": "#fdecd2", "brightBlack": "#8fb6bc", "brightRed": "#ff8f6b", "brightGreen": "#8fd9a8", "brightYellow": "#ffd479", "brightBlue": "#8fd9e0", "brightMagenta": "#ffb07a", "brightCyan": "#8fd9e0", "brightWhite": "#ffffff" }

Hide
Type `CLI="$PWD/dist/cli.mjs"; imgeneer() { node "$CLI" "$@"; }; unset CI CLAUDECODE AI_AGENT AGENT; mkdir -p /tmp/imgeneer-demo && cd /tmp/imgeneer-demo && rm -f otter.png && PS1='$ '; clear`
Enter
Sleep 1s
Show

Sleep 500ms
Type "imgeneer"
Enter
Wait+Screen /should the image show/
Sleep 700ms
Type "an otter astronaut waving, flat vector"
Sleep 500ms
Enter
Wait+Screen /◆  Model/
Sleep 1.5s
Enter
Wait+Screen /◆  Ratio/
Sleep 1s
Enter
Wait+Screen /◆  Size/
Sleep 1s
Enter
Wait+Screen /◆  Quality/
Sleep 1s
Enter
Wait+Screen /◆  Background/
Sleep 700ms
Down
Sleep 900ms
Enter
Wait+Screen /◆  Save as/
Sleep 500ms
Type "otter.png"
Sleep 500ms
Enter
Wait+Screen@90s /\$0\.\d+, \d+s/
Sleep 4s
