"""生成不含本机测试号和私有设置的微信小游戏离线工程。"""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json

base = Path(__file__).resolve().parent
root = base / 'project'
target = base / '王女远征队-微信小游戏-本地测试.zip'
assert not (root / 'config.js').read_text().count('adunit-'), '请先移除本机广告位'
with ZipFile(target,'w',ZIP_DEFLATED,compresslevel=6) as archive:
    for f in sorted(root.rglob('*')):
        if not f.is_file() or f.name == 'project.private.config.json' or any(x.startswith('.') for x in f.relative_to(root).parts):
            continue
        member = f.relative_to(base).as_posix()
        if f.name == 'project.config.json':
            config = json.loads(f.read_text())
            config['appid'] = ''
            config.pop('isGameTourist',None)
            archive.writestr(member,json.dumps(config,ensure_ascii=False,indent=2))
        else:
            archive.write(f,member)
with ZipFile(target) as archive:
    assert not archive.testzip()
    assert json.loads(archive.read('project/project.config.json'))['appid'] == ''
    assert 'project/project.private.config.json' not in archive.namelist()
    for f in (base / 'src').glob('*.js'):
        assert archive.read('project/'+f.name)==f.read_bytes()
    print('已验证工程包',len(archive.namelist()),'项',target.stat().st_size,'字节')
