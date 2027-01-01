import pathlib,sys,re
d=pathlib.Path(__file__).parent; r=lambda n:(d/n).read_text(encoding='utf8')
app=r('app.js').replace('/*BLE*/',r('ble.js')).replace('/*DRIVE*/',r('drive.js')).replace('/*GARMIN*/',r('garmin.js')).replace('/*ANALISE*/',r('analise.js')).replace('/*SERIES*/',r('series.js')).replace('/*TELA*/',r('tela.js')).replace('/*CAUSAS*/',r('causas.js')).replace('/*TREINO*/',r('treino.js')).replace('/*CORRIDA*/',r('corrida.js')).replace('/*MEDIR*/',r('medir.js')).replace('/*COMIDA*/',re.sub(r'(?m)^if \(typeof module.*$','',r('nut.js'))+r('rotina.js')+r('resultado.js'))
cid=(d/'client_id.txt').read_text().strip() if (d/'client_id.txt').exists() else ''
app=app.replace("const CLIENT_ID = '';",f"const CLIENT_ID = '{cid}';")
import base64
F=d.parent/'fontes'
face=lambda n,f,w:"@font-face{font-family:'%s';font-weight:%s;font-display:swap;src:url(data:font/woff2;base64,%s) format('woff2')}\n"%(n,w,base64.b64encode((F/f).read_bytes()).decode())
face=lambda n,f:"@font-face{font-family:'%s';font-weight:200 900;font-stretch:62%% 125%%;font-display:swap;src:url(data:font/woff2;base64,%s) format('woff2')}\n"%(n,base64.b64encode((F/f).read_bytes()).decode())
fonts={'grade':face('Archivo','archivo-latin-wdth-normal.woff2'),'registro':face('Archivo','archivo-latin-wdth-normal.woff2')}
SEG='<div class="seg" role="group" aria-label="Período"><button type="button" data-d="30">30 dias</button><button type="button" data-d="90">3 meses</button><button type="button" data-d="365">1 ano</button><button type="button" data-d="0">Tudo</button></div>'
for look in ('grade',):
    out=f'''<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="color-scheme" content="light dark">
<title>Minha balança</title>
<meta name="theme-color" content="#111111">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black">
<meta name="apple-mobile-web-app-title" content="Minha balança">
<link rel="icon" href="icone.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="icone.png">
<!--
  Lê balanças da plataforma Fitdays/ICOMON por Web Bluetooth. Os dados ficam no aparelho e, se você entrar com o Google, numa pasta do seu Drive.
  Licença GPL-3.0-or-later: https://www.gnu.org/licenses/gpl-3.0.html
  Protocolos e a fórmula WLA25 adaptados de projetos GPL-3.0:
    openScale (oliexdev) https://github.com/oliexdev/openScale
    ble-scale-sync (KristianP26, turmacar) https://github.com/KristianP26/ble-scale-sync
  Também consultados (MIT): Minims/ha-lepulse-scale, s-bed/ha-fitdays, dandwhelan/fitdays-lefu-scale
  Fontes embutidas, licença SIL OFL 1.1: Archivo (Omnibus-Type)
-->
<style>
{fonts[look]}{r('estilo.css')}</style>
</head>
<body>
{r('body.html')}
<script id="core">
{r('core.js')}</script>
<script>
(() => {{
{app}}})();
</script>
</body>
</html>
'''
    (d.parent/f'index-{look}.html').write_text(out,encoding='utf8')
