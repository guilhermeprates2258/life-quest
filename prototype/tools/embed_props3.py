import pathlib
import os as _os
PACKS = _os.environ.get('LQ_PACKS', str(__import__('pathlib').Path(__file__).resolve().parents[3] / 'art-packs'))  # purchased packs, kept out of git
WORK = _os.environ.get('LQ_WORK', str(__import__('pathlib').Path(__file__).resolve().parents[1] / 'out' / 'work'))
import json,re
p=str(pathlib.Path(__file__).resolve().parents[1] / 'src' / 'assets.js'); s=open(p).read()
P=json.load(open(WORK + '/props3.json'))
s=re.sub(r"const PROPS3_PNG = '[^']*';",lambda m:"const PROPS3_PNG = '"+P['atlas']+"';",s)
i=s.index("const PROPS3_PNG"); j=s.index("Object.assign(PROPS_META, ",i); k=s.index(");\n",j)
s=s[:j]+"Object.assign(PROPS_META, "+json.dumps(P['meta'])+s[k:]
open(p,'w').write(s); print('embedded', len(P['meta']))
