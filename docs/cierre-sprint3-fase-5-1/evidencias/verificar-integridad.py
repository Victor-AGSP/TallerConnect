from pathlib import Path
import hashlib,json,subprocess,stat,datetime,os
root=Path('/tmp/tallerconnect-fase-5-1-20261128');ev=root/'docs/cierre-sprint3-fase-5-1/evidencias';backend=Path('/home/victor/Documents/Proyectos/TallerConnect-backend-readonly');base=json.loads((ev/'linea-base.json').read_text())
expected={};mismatch=[];missing=[]
for row in (backend/'AUDIT_SHA256SUMS.txt').read_text().splitlines():
 digest,name=row.split('  ',1);expected[name.removeprefix('./')]=digest;p=backend/name
 if not p.is_file():missing.append(name)
 elif hashlib.sha256(p.read_bytes()).hexdigest()!=digest:mismatch.append(name)
actual={str(p.relative_to(backend)) for p in backend.rglob('*') if p.is_file()};added=sorted(actual-set(expected)-{'AUDIT_SHA256SUMS.txt'});writable=[str(p.relative_to(backend)) for p in backend.rglob('*') if p.is_file() and p.stat().st_mode&0o222]
check={'manifest_archivos':len(expected),'verificados':len(expected)-len(missing)-len(mismatch),'faltantes':missing,'modificados':mismatch,'adicionales':added,'archivos_con_bits_escritura':writable,'manifest_sha256':hashlib.sha256((backend/'AUDIT_SHA256SUMS.txt').read_bytes()).hexdigest()};assert len(expected)==1027 and not(missing or mismatch or added or writable)
run=lambda *cmd:subprocess.check_output(cmd,cwd=root,text=True).strip()
refs=run('git','show-ref').splitlines();old=[r for r in base['refs_iniciales'] if 'refs/heads/fix/sprint3-cierre-pendientes-fase-5-1' not in r];changed=[r for r in old if r not in refs];configs={p:hashlib.sha256((root/p).read_bytes()).hexdigest() for p in base['hashes_config']};assert configs==base['hashes_config'] and not changed
orig=[]
for d in ['/home/victor/Documents/Proyectos/TallerConnect','/home/victor/Documents/Proyectos/TallerConnect-integracion-final-20261128']:
 p=Path(d);orig.append({'worktree':d,'head':subprocess.check_output(['git','rev-parse','HEAD'],cwd=p,text=True).strip(),'status':subprocess.check_output(['git','status','--porcelain'],cwd=p,text=True).splitlines()})
fsck=subprocess.run(['git','fsck','--connectivity-only','--no-dangling'],cwd=root,capture_output=True,text=True);(ev/'git-fsck.txt').write_text(fsck.stdout+fsck.stderr);assert fsck.returncode==0
assert run('git','merge-base','origin/main','HEAD')==base['sha_inicial']
result={'fecha_utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'backend':check,'referencias_originales_modificadas':changed,'config_hashes':configs,'origin_main':run('git','rev-parse','origin/main'),'head_validado':run('git','rev-parse','HEAD'),'branch':run('git','branch','--show-current'),'worktrees_originales':orig,'fsck_exit':fsck.returncode,'no_push_ejecutado':True,'alcance':'No env/package/app/Jest/dependencias/backend/Jira modificados; solo rama aislada. Antes del commit documental final.'}
(ev/'integridad-final.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));print(json.dumps(result,ensure_ascii=False,indent=2))
