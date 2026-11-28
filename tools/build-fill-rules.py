#!/usr/bin/env python3
"""Find fields that Premiere 2026+ stops writing when they hold their default
value, which Premiere 2025 still expects, and write fill rules for them.

Usage: python3 -I tools/build-fill-rules.py <old-list.txt> <new-list.txt> > rules.json
  old-list: projects saved by the target release and the ones before it
  new-list: projects saved by the first release that omits defaults (2026)

A rule is kept when the old release writes the field in >= 99.5% of objects,
the new release leaves it out of some objects, and the value it leaves out is
clear: the old value the new release never writes explicitly (the default).
"""
import gzip, json, sys, collections, xml.etree.ElementTree as ET

def load(paths):
    for p in paths:
        try:
            raw = open(p, 'rb').read()
            s = gzip.decompress(raw) if raw[:2] == b'\x1f\x8b' else raw
            yield ET.fromstring(s)
        except Exception:
            continue

def stats(paths):
    inst = collections.Counter(); pres = collections.Counter()
    vals = collections.defaultdict(collections.Counter)
    order = collections.defaultdict(collections.Counter)  # (path) -> Counter of (a,b) a-before-b
    kind = {}
    names = collections.defaultdict(collections.Counter)   # MatchName -> DisplayName
    for r in load(paths):
        def walk(e, path):
            inst[path] += 1
            tags = []
            for c in e:
                if c.tag in tags:
                    continue
                tags.append(c.tag)
                isobj = 'ObjectID' in c.attrib or 'ObjectUID' in c.attrib
                ref = 'ObjectRef' in c.attrib or 'ObjectURef' in c.attrib
                k = 'leaf' if (len(c) == 0 and not ref and not c.attrib) else 'other'
                kind.setdefault((path, c.tag), k)
                pres[(path, c.tag)] += 1
                if k == 'leaf':
                    vals[(path, c.tag)][(c.text or '').strip()] += 1
                if len(c) and not isobj:
                    walk(c, path + '/' + c.tag)
            for i, a in enumerate(tags):
                for b in tags[i + 1:]:
                    order[path][(a, b)] += 1
        for top in r:
            if 'ObjectID' in top.attrib or 'ObjectUID' in top.attrib:
                walk(top, top.tag + '|' + top.attrib.get('ClassID', ''))
                mn = top.find('MatchName'); dn = top.find('AudioComponent/Component/DisplayName')
                if mn is not None and dn is not None and dn.text:
                    names[mn.text].update([dn.text])
    return inst, pres, vals, order, kind, names

old = open(sys.argv[1]).read().split('\n'); new = open(sys.argv[2]).read().split('\n')
oi, op, ov, oo, ok, onames = stats([p for p in old if p])
ni, np_, nv, _, _, _ = stats([p for p in new if p])
rules = collections.defaultdict(lambda: {'fill': {}, 'order': []})
skipped = []
for (path, f), c in op.items():
    if '/Node/Properties' in path or path.endswith('/Properties'):
        continue
    if oi[path] < 3 or c / oi[path] < 0.995 or ni[path] == 0:
        continue
    npres = np_[(path, f)] / ni[path]
    if npres > 0.9999:
        continue
    if ok.get((path, f)) != 'leaf':
        skipped.append({'path': path, 'field': f, 'why': 'not a plain value', 'newPresent': round(npres, 4)})
        continue
    written = set(nv[(path, f)])
    cands = [(v, n) for v, n in ov[(path, f)].most_common() if v not in written]
    tot = sum(n for _, n in cands)
    if f == 'DisplayName' and path.startswith('AudioFilterComponent|'):
        rules[path]['fill'][f] = {'byMatchName': {m: n.most_common(1)[0][0] for m, n in onames.items()}}
    elif cands and cands[0][1] >= 0.5 * tot:
        rules[path]['fill'][f] = cands[0][0]
    elif not cands and len(ov[(path, f)]) == 1:
        rules[path]['fill'][f] = next(iter(ov[(path, f)]))
    else:
        skipped.append({'path': path, 'field': f, 'why': 'no clear default', 'newPresent': round(npres, 4),
                        'old': ov[(path, f)].most_common(3)})
for path, r in rules.items():
    # canonical child order of the old release (pairwise majority, stable sort)
    tags = [t for (p, t) in op if p == path]
    pairs = oo[path]
    import functools
    def cmpf(a, b):
        return -1 if pairs[(a, b)] > pairs[(b, a)] else (1 if pairs[(b, a)] > pairs[(a, b)] else 0)
    r['order'] = sorted(tags, key=functools.cmp_to_key(cmpf))
json.dump({'rules': rules, 'skipped': skipped}, sys.stdout, ensure_ascii=False, indent=1, sort_keys=True)
