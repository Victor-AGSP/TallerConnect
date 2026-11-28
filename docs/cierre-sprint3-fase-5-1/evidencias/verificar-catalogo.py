from pathlib import Path
import json,re,sys
root=Path('/tmp/tallerconnect-fase-5-1-20261128');ev=root/'docs/cierre-sprint3-fase-5-1/evidencias';label=sys.argv[1];norm=lambda x:re.sub(r'\{[^}]+\}','{}',x.split('?')[0]).rstrip('/')
ops=json.loads((ev/'SCRUM-131-endpoints.json').read_text())['operations'];expected={(x['method'],norm(x['path'])) for x in ops};s=(root/'docs/catalogo-endpoints-gateway.md').read_text();present={(m,norm(p)) for m,p in re.findall(r'^\| `(GET|POST|PATCH|PUT|DELETE|HEAD|OPTIONS)` \| `([^`]+)`',s,re.M)}
required=['X-Notificaciones-Total','X-Notificaciones-No-Leidas','notificacionRespuestaSchema','mapContractNotification','envio-inicial','D-4','B-01','B-11','SIN_VERIFICACION_AUTENTICADA']
missing=sorted(expected-present);obsolete=sorted(present-expected);terms=[t for t in required if t not in s];result={'tipo':'VALIDACION_DOCUMENTAL_ESTATICA','fase':label,'operaciones_fuente':len(expected),'operaciones_documentadas':len(present),'faltantes':missing,'obsoletas_o_no_usadas':obsolete,'campos_contexto_ausentes':terms,'rutas_con_contrato':sum(o['contract'] for o in ops),'PASS':not (missing or obsolete or terms)}
(ev/f'SCRUM-131-catalogo-{label}.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));print(json.dumps(result,ensure_ascii=False,indent=2));sys.exit(0 if result['PASS'] else 1)
