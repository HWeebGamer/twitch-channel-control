const fs = require("node:fs");
process.chdir(__dirname);
const shell = fs.readFileSync("player.html", "utf8");
fs.writeFileSync("doom.html", shell.replace("ENGINE_BASE64", fs.readFileSync("doom.js").toString("base64")));
