/** Syntax colors drawn from the mascot. Every color passes 4.5:1 on the code background. */
export const codeTheme = {
  name: "imgeneer-code",
  type: "dark",
  colors: { "editor.background": "#073540", "editor.foreground": "#fdecd2" },
  tokenColors: [
    { scope: ["comment"], settings: { foreground: "#8fb6bc" } },
    { scope: ["string", "punctuation.definition.string"], settings: { foreground: "#ffb07a" } },
    { scope: ["constant.other.option", "support.type.property-name"], settings: { foreground: "#8fd9e0" } },
    { scope: ["constant.numeric", "constant.language"], settings: { foreground: "#ffd479" } },
    { scope: ["keyword", "storage"], settings: { foreground: "#ffd479" } },
  ],
};
