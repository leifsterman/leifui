#!/usr/bin/env node
// LeifUI – leichte JPG-Kopien (Breite 560) der Prüfbilder für die Urteilsseiten: bilder/x.png → bilder-web/x.jpg.
//   node leifui/src/bilder-web.mjs <ordner> [<ordner> …]
import { spawnSync } from "node:child_process";
import path from "node:path";
import { PAKET } from "./orte.mjs";
const py = path.join(PAKET, ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const code = "import sys,os;from PIL import Image\nd=sys.argv[1];o=os.path.join(d,'bilder-web');os.makedirs(o,exist_ok=True)\nfor f in os.listdir(os.path.join(d,'bilder')):\n if f.endswith('.png') and f.count('-')<9:\n  i=Image.open(os.path.join(d,'bilder',f)).convert('RGB');w=560;i.resize((w,max(1,int(i.height*w/i.width)))).save(os.path.join(o,f[:-4]+'.jpg'),quality=82)\nprint(len(os.listdir(o)))";
for (const d of process.argv.slice(2)) { const r = spawnSync(py, ["-c", code, path.resolve(d)], { encoding: "utf8" }); console.log(d, r.status === 0 ? `${r.stdout.trim()} Bilder` : r.stderr.slice(-200)); }
