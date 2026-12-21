import { mkdirSync,readFileSync,writeFileSync,copyFileSync,readdirSync } from "node:fs";
const dep="node_modules/specimen-locale-rules-data";
for(const [src,dest] of [["dist","dist"],[dep+"/dist","vendor/specimen-locale-rules-data"]]){
 mkdirSync("docs/"+dest,{recursive:true});
 for(const f of readdirSync(src).filter(f=>f.endsWith(".js"))){
 writeFileSync("docs/"+dest+"/"+f,readFileSync(src+"/"+f,"utf8").replace(/^\/\/# sourceMappingURL=.*$/gm,""));
 }
}
mkdirSync("docs/data-packages/specimen-locale-rules-data",{recursive:true});
copyFileSync(dep+"/data/locale-rules-addon.tsv","docs/data-packages/specimen-locale-rules-data/locale-rules-addon.tsv");
copyFileSync("THIRD-PARTY-LICENSES.md","docs/licenses.txt");
copyFileSync("demo/styles.css","docs/styles.css");
for(const f of ["app.js","index.html"])writeFileSync("docs/"+f,readFileSync("demo/"+f,"utf8").replaceAll('"../','"./').replace('</main>','<a href="./licenses.txt">Licenses</a></main>'));
