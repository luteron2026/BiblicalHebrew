"""Minimal reader for Text-Fabric (.tf) feature files.

Only what build_data.py needs: node features and the oslots edge feature.
Format reference: https://annotation.github.io/text-fabric/tf/about/fileformats.html
"""
import os


def _unesc(s):
    return s.replace("\\t", "\t").replace("\\n", "\n").replace("\\\\", "\\")


def _parse_nodes(spec):
    out = []
    for part in spec.split(","):
        if "-" in part:
            a, b = part.split("-")
            out.extend(range(int(a), int(b) + 1))
        else:
            out.append(int(part))
    return out


def _read_lines(path):
    with open(path, encoding="utf8") as f:
        lines = f.read().split("\n")
    i = 0
    is_edge = False
    while i < len(lines) and lines[i].startswith("@"):
        if lines[i] == "@edge":
            is_edge = True
        i += 1
    # skip the single blank line after the header
    if i < len(lines) and lines[i] == "":
        i += 1
    if lines and lines[-1] == "":
        lines = lines[:-1]
    return is_edge, lines[i:]


def load_feature(tfdir, name):
    """Return dict node -> value (str)."""
    is_edge, lines = _read_lines(os.path.join(tfdir, name + ".tf"))
    assert not is_edge, name
    data = {}
    prev = 0
    for line in lines:
        if "\t" in line:
            spec, val = line.split("\t", 1)
            nodes = _parse_nodes(spec)
        else:
            val = line
            nodes = [prev + 1]
        val = _unesc(val)
        for n in nodes:
            data[n] = val
        prev = nodes[-1]
    return data


def load_oslots(tfdir):
    """Return dict node -> (first_slot, last_slot)."""
    _, lines = _read_lines(os.path.join(tfdir, "oslots.tf"))
    data = {}
    prev = 0
    for line in lines:
        if "\t" in line:
            spec, slots = line.split("\t", 1)
            node = int(spec)
        else:
            node = prev + 1
            slots = line
        s = _parse_nodes(slots)
        data[node] = (s[0], s[-1])
        prev = node
    return data


def load_otype(tfdir):
    """Return list of (first, last, type)."""
    _, lines = _read_lines(os.path.join(tfdir, "otype.tf"))
    out = []
    for line in lines:
        spec, typ = line.split("\t")
        if "-" in spec:
            a, b = spec.split("-")
        else:
            a = b = spec
        out.append((int(a), int(b), typ))
    return out
