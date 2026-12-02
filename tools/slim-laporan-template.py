# Alat pengembang (opsional, butuh Python + Pillow): rampingkan file "Format Laporan KP dan RO" menjadi public/assets/laporan-template.pptx.
# Pakai: python3 tools/slim-laporan-template.py Format_Laporan_KP_dan_RO.pptx public/assets/laporan-template.pptx
# Buat template ramping: master1 + layout 1,7,12,14 saja; tanpa slide; gambar diperkecil.
import os, re, shutil, sys, io, zipfile, posixpath
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
z = zipfile.ZipFile(src)
files = {n: z.read(n) for n in z.namelist()}
KEEP_LAYOUTS = {1: 'cover', 7: 'content', 12: 'closing', 14: 'agenda'}
def rels_of(part):
    d, b = posixpath.split(part); return f'{d}/_rels/{b}.rels'
# master1: buang layout lain
m = files['ppt/slideMasters/slideMaster1.xml'].decode()
mr = files[rels_of('ppt/slideMasters/slideMaster1.xml')].decode()
rid_of = dict(re.findall(r'Id="(rId\d+)"[^>]*Target="../slideLayouts/slideLayout(\d+).xml"', mr))
for rid, n in rid_of.items():
    if int(n) not in KEEP_LAYOUTS:
        m = re.sub(rf'<p:sldLayoutId [^>]*r:id="{rid}"/>', '', m)
        mr = re.sub(rf'<Relationship Id="{rid}"[^>]*/>', '', mr)
files['ppt/slideMasters/slideMaster1.xml'] = m.encode(); files[rels_of('ppt/slideMasters/slideMaster1.xml')] = mr.encode()
# presentation: hanya master1, tanpa slide & notes master
p = files['ppt/presentation.xml'].decode()
p = re.sub(r'<p:sldMasterId id="\d+" r:id="rId2"/>', '', p)
p = re.sub(r'<p:notesMasterIdLst>.*?</p:notesMasterIdLst>', '', p)
p = re.sub(r'<p:sldIdLst>.*?</p:sldIdLst>', '', p)
files['ppt/presentation.xml'] = p.encode()
pr = files['ppt/_rels/presentation.xml.rels'].decode()
pr = re.sub(r'<Relationship Id="rId\d+" Type="[^"]*/(slide|notesMaster)" Target="[^"]*"/>', '', pr)
pr = re.sub(r'<Relationship Id="rId2" [^>]*/>', '', pr)
files['ppt/_rels/presentation.xml.rels'] = pr.encode()
# reachable closure from root rels
reach = set(); stack = ['[Content_Types].xml', '_rels/.rels', 'ppt/presentation.xml', 'docProps/app.xml', 'docProps/core.xml']
def walk(part):
    if part in reach or part not in files: return
    reach.add(part); r = rels_of(part)
    if r in files:
        reach.add(r)
        for t, mode in re.findall(r'Target="([^"]+)"(?: TargetMode="(\w+)")?', files[r].decode()):
            if mode == 'External': continue
            base = posixpath.dirname(part) if part != '_rels/.rels' else ''
            walk(posixpath.normpath(posixpath.join(base, t)).lstrip('/'))
for t in re.findall(r'Target="([^"]+)"', files['_rels/.rels'].decode()): walk(t.lstrip('/'))
for f in ['[Content_Types].xml', '_rels/.rels']: reach.add(f)
for n in list(files):
    if n not in reach: del files[n]
# content types: hapus override yg partnya hilang
ct = files['[Content_Types].xml'].decode()
ct = re.sub(r'<Override PartName="/([^"]+)"[^>]*/>', lambda mm: mm.group(0) if mm.group(1) in files else '', ct)
files['[Content_Types].xml'] = ct.encode()
# perkecil gambar raster besar
for n in list(files):
    if n.startswith('ppt/media/') and n.endswith('.png'):
        im = Image.open(io.BytesIO(files[n])); w, h = im.size; lim = 1400
        if max(w, h) > lim:
            k = lim / max(w, h); im = im.resize((round(w * k), round(h * k)), Image.LANCZOS)
        b = io.BytesIO()
        if len(files[n]) > 400000: im = im.quantize(256, method=Image.FASTOCTREE, dither=Image.FLOYDSTEINBERG)
        im.save(b, 'PNG', optimize=True)
        if len(b.getvalue()) < len(files[n]): files[n] = b.getvalue()
order = ['[Content_Types].xml', '_rels/.rels'] + sorted(n for n in files if n not in ('[Content_Types].xml', '_rels/.rels'))
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as o:
    for n in order: o.writestr(n, files[n])
print('parts', len(files), 'size', os.path.getsize(out))
for n in order: print(n, len(files[n]))
