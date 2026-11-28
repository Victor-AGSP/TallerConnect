from pathlib import Path
import json,sys
root=Path('/tmp/tallerconnect-fase-5-1-20261128');results=[]
for platform in ['web','android']:
 folder=Path('/tmp/tc51-export-'+platform);files=[p for p in folder.rglob('*') if p.is_file()];official=0;metro=0;forbidden=[]
 for p in files:
  b=p.read_bytes();official+=b.count(b'https://api-tallerconnect.inf.uct.cl/api');metro+=b.count(b'http://localhost:8081');clean=b.replace(b'http://localhost:8081',b'')
  for value in [b'localhost',b'10.0.2.2',b'127.0.0.1',b'https://tallerconect.vercel.app/api']:
   n=clean.count(value)
   if n:forbidden.append({'file':str(p.relative_to(folder)),'literal':value.decode(),'count':n})
 results.append({'plataforma':platform,'directorio':str(folder),'archivos':len(files),'gateway_oficial_ocurrencias':official,'metro_excepcion_literal':metro,'referencias_no_permitidas':forbidden,'PASS':bool(files) and official>0 and not forbidden})
result={'metodo':'Lectura binaria de todos los archivos exportados; regla exacta de scripts/verify-integration-build.mjs, sin repetir exportación. No acredita SCRUM-203 ni APK.','resultados':results};(root/'docs/cierre-sprint3-fase-5-1/evidencias/bundles-verificados.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));print(json.dumps(result,ensure_ascii=False,indent=2));sys.exit(0 if all(r['PASS'] for r in results) else 1)
