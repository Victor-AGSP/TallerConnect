from pathlib import Path
import subprocess,sys,json,os,datetime,time
root=Path('/tmp/tallerconnect-fase-5-1-20261128');ev=root/'docs/cierre-sprint3-fase-5-1/evidencias';name=sys.argv[1];cmd=sys.argv[2:];env=os.environ.copy();env.update(CI='1',EXPO_NO_DOTENV='1',EXPO_NO_TELEMETRY='1');start=time.time()
for k in list(env):
 if k.startswith('EXPO_PUBLIC_'):del env[k]
if name.startswith('export'):
 env.update(EXPO_PUBLIC_APP_ENV='integration',EXPO_PUBLIC_API_URL='https://api-tallerconnect.inf.uct.cl/api',EXPO_PUBLIC_USE_MOCK_AUTH='false',EXPO_PUBLIC_USE_MOCK_SERVICES='false',EXPO_PUBLIC_DEMO_WORKFLOW='false')
with (ev/(name+'.txt')).open('w') as f:r=subprocess.run(cmd,cwd=root,env=env,stdout=f,stderr=subprocess.STDOUT)
result=dict(nombre=name,comando=cmd,exit_code=r.returncode,segundos=round(time.time()-start,2),inicio_utc=datetime.datetime.fromtimestamp(start,datetime.timezone.utc).isoformat(),head=subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),rama=subprocess.check_output(['git','branch','--show-current'],cwd=root,text=True).strip(),entorno={k:v for k,v in env.items() if k in ['CI','EXPO_NO_DOTENV','EXPO_NO_TELEMETRY'] or k.startswith('EXPO_PUBLIC_')})
(ev/(name+'.json')).write_text(json.dumps(result,ensure_ascii=False,indent=2));print(json.dumps(result,ensure_ascii=False))
