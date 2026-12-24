# Records the demo for the README and docs. Run from the repository root:
#   npm run build && vhs demo.tape
# This makes one real image, which costs about $0.04. The site plays the mp4 from a bucket: see AGENTS.md.
Output assets/demo.gif
Output "/tmp/demo.mp4"

Set Shell bash
Set FontFamily "JetBrains Mono"
Set FontSize 20
Set Width 1200
Set Height 520
Set Padding 32
Set TypingSpeed 45ms
Set Theme { "name": "imgeneer", "background": "#073540", "foreground": "#fdecd2", "cursor": "#ffb07a", "selection": "#135260", "black": "#073540", "red": "#ff8f6b", "green": "#8fd9a8", "yellow": "#ffd479", "blue": "#8fd9e0", "magenta": "#ffb07a", "cyan": "#8fd9e0", "white": "#fdecd2", "brightBlack": "#8fb6bc", "brightRed": "#ff8f6b", "brightGreen": "#8fd9a8", "brightYellow": "#ffd479", "brightBlue": "#8fd9e0", "brightMagenta": "#ffb07a", "brightCyan": "#8fd9e0", "brightWhite": "#ffffff" }

Hide
Type `CLI="$PWD/dist/cli.mjs"; imgeneer() { node "$CLI" "$@"; }; unset CI CLAUDECODE AI_AGENT AGENT; mkdir -p /tmp/imgeneer-demo && cd /tmp/imgeneer-demo && rm -f panda.png && PS1='$ '; clear`
Enter
Sleep 1s
Show

Sleep 500ms
Type "imgeneer models"
Enter
Sleep 2.5s

Type `imgeneer gen "a red panda reading a blueprint, flat vector" -o panda.png`
Sleep 400ms
Enter
Wait+Screen@90s /\$0\.\d+, \d+s/
Sleep 3s
