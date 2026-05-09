import re
import json
from pathlib import Path
root = Path('.')
keys = set()
for path in root.rglob('*.tsx'):
    text = path.read_text(encoding='utf-8')
    for m in re.finditer(r't\(\s*["\']([^"\']+)["\']\s*\)', text):
        keys.add(m.group(1))
print('keys count', len(keys))
for file in ['src/locales/en.json','src/locales/ar.json']:
    try:
        data = json.loads(Path(file).read_text(encoding='utf-8'))
    except Exception as e:
        print('ERROR reading', file, e)
        data = {}
    missing = sorted(k for k in keys if k not in data)
    print(file, 'missing', len(missing))
    for key in missing:
        print(key)
