import json
t=open('template.html').read()
css=open('app.css').read()
FILES=['core.js','cloud.js','v_dbfolder.js','v_supa.js','v_dash.js','v_ingreso.js','v_multi.js','v_filtros.js','v_campo.js','v_asig.js','v_cosecha.js','v_vac.js','v_vacmod.js','v_personal.js','v_util.js','v_matriz.js','v_regla.js','v_nomhist.js','v_empaque.js','v_nomina.js','v_rolxl.js','v_prestamos.js','v_reportes.js','v_pdf.js','v_contrat.js','v_ctpago.js','v_ctarea.js','v_ctcierre.js','v_comali.js','v_comest.js','v_cajas.js','resumen_tpl.js','v_resumen.js','v_bancos.js','v_servp.js','v_actuarial.js','v_cortes.js','v_roladm.js','v_nomadm.js','v_admin.js','v_rubros.js','v_fondos.js','v_otros.js','v_hoja.js','v_benef.js','v_roles.js','v_emprep.js','v_empref.js','v_empsol.js','v_camprep.js','v_lotes.js','v_datepick.js','v_bi.js','v_calpag.js','v_feriados.js','v_manual.js','v_ia.js','v_acceso.js','v_param.js']
import os, re
GH=bool(os.environ.get('VF_GH'))
def src(f):
    # Los fuentes de este repositorio ya vienen sin datos personales (edición GitHub).
    return open(f).read()
js='\n'.join(src(f) for f in FILES)
import os
url=os.environ.get('VF_URL','')
js=js.replace('/*__URL__*/',url).replace('/*__DEMO__*/false', 'true' if os.environ.get('VF_DEMO') else 'false')
import subprocess
qr=subprocess.run(['node','qr.js',url],capture_output=True,text=True).stdout if url else ''
js=js.replace('/*__QR__*/',qr)
jz=open('jszip.min.js').read()
data=open(os.environ.get('VF_DATA','data_gh.json')).read().replace('</','<\\/')
for k,v in [('/*__CSS__*/',css),('/*__JSZIP__*/',jz),('/*__JS__*/',js),('/*__DATA__*/',data)]:
    t=t.replace(k,v,1) if k!='/*__DATA__*/' else t.replace(k,v,1)
open(os.environ.get('VF_OUT','SISTEMA_NOMINA_VIESFRUT_2026.html'),'w').write(t)
import os;print(os.path.getsize(os.environ.get('VF_OUT','SISTEMA_NOMINA_VIESFRUT_2026.html')))
