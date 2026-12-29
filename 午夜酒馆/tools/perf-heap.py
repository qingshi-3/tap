"""Compare Chrome heap snapshots from a single perf-retain run, using strong paths."""
import argparse
from collections import Counter, deque
import json
from pathlib import Path


class Snapshot:
    def __init__(self, filename):
        with filename.open(encoding="utf8") as source:
            data = json.load(source)
        meta = data["snapshot"]["meta"]
        self.nodes = data["nodes"]
        self.edges = data["edges"]
        self.strings = data["strings"]
        self.node_types = meta["node_types"][0]
        self.edge_types = meta["edge_types"][0]
        self.stride = len(meta["node_fields"])
        self.edge_stride = len(meta["edge_fields"])
        if meta["node_fields"][:5] != ["type", "name", "id", "self_size", "edge_count"]:
            raise ValueError("Unexpected node schema")
        if meta["edge_fields"][:3] != ["type", "name_or_index", "to_node"]:
            raise ValueError("Unexpected edge schema")
        self.offsets = range(0, len(self.nodes), self.stride)

    def name(self, offset):
        return self.strings[self.nodes[offset + 1]]

    def sizes(self):
        sizes = Counter()
        for offset in self.offsets:
            kind = self.node_types[self.nodes[offset]]
            label = "(strings)" if "string" in kind else self.name(offset)
            sizes[kind + ":" + label] += self.nodes[offset + 3]
        return sizes

    def parents(self):
        # Edge targets are node array offsets. Use a breadth-first traversal from GC roots.
        start = {}
        pos = 0
        for offset in self.offsets:
            start[offset] = pos
            pos += self.nodes[offset + 4] * self.edge_stride
        result = {0: None}
        queue = deque([0])
        while queue:
            parent = queue.popleft()
            end = start[parent] + self.nodes[parent + 4] * self.edge_stride
            for j in range(start[parent], end, self.edge_stride):
                kind, index, child = self.edges[j:j + 3]
                edge = self.edge_types[kind]
                if edge == "weak" or child in result:
                    continue
                key = "#" if edge in ("hidden", "element") else self.strings[index]
                result[child] = parent, key
                queue.append(child)
        return result


def compare(old, new, target):
    delta = new.sizes()
    delta.subtract(old.sizes())
    print("Net self bytes", sum(delta.values()))
    for label, size in delta.most_common(20):
        print(size, label[:100])
    old_ids = {old.nodes[i + 2] for i in old.offsets}
    parents = new.parents()
    paths = Counter()
    for offset in new.offsets:
        if new.name(offset) != target or new.nodes[offset + 2] in old_ids or offset not in parents:
            continue
        names = []
        while offset and len(names) < 12:
            parent, key = parents[offset]
            names.append(new.name(parent)[:60] + "[" + key + "]")
            offset = parent
        paths[" ← ".join(names)] += 1
    print("New reachable", target, sum(paths.values()))
    for path, count in paths.most_common(60):
        print(count, path)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("old", type=Path)
    parser.add_argument("new", type=Path)
    parser.add_argument("--target", default="CanvasRenderingContext2D")
    args = parser.parse_args()
    compare(Snapshot(args.old), Snapshot(args.new), args.target)
