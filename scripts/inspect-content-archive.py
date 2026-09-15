"""Inspect a release archive without accepting links, traversal, or special files."""
import pathlib
import sys
import tarfile

archive, destination = sys.argv[1:]
root = pathlib.Path(destination).resolve()
with tarfile.open(archive, "r:*") as source:
    members = source.getmembers()
    names = set()
    size = 0
    for member in members:
        path = pathlib.PurePosixPath(member.name)
        if not member.name or path.is_absolute() or ".." in path.parts or "\\" in member.name:
            raise ValueError("artifact.path: unsafe archive path")
        target = root.joinpath(*path.parts).resolve()
        if not target.is_relative_to(root) or (target == root and not member.isdir()):
            raise ValueError("artifact.path: archive entry escapes the inspection directory")
        if path.as_posix() in names:
            raise ValueError("artifact.path: duplicate archive entry")
        names.add(path.as_posix())
        if not member.isdir() and not member.isfile():
            raise ValueError("artifact.type: archive links and special files are forbidden")
        size += member.size
        if member.size > 50_000_000 or size > 250_000_000 or len(members) > 10_000:
            raise ValueError("artifact.size: archive exceeds inspection limits")
    for member in members:
        target = root.joinpath(*pathlib.PurePosixPath(member.name).parts)
        if member.isdir():
            target.mkdir(parents=True, exist_ok=True)
        else:
            target.parent.mkdir(parents=True, exist_ok=True)
            content = source.extractfile(member)
            if content is None:
                raise ValueError("artifact.read: archive content cannot be read")
            with content, target.open("xb") as output:
                output.write(content.read())
