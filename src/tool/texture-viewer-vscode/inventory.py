"""Refresh the checked-in API enum data from SDK headers and Khronos registries."""

import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

sdk, vk, gl, metal = map(Path, sys.argv[1:])
catalog = {}
for api, filename, prefix in [
    ("DXGI", "dxgiformat.h", "DXGI_FORMAT_"),
    ("D3D9", "d3d9types.h", "D3DFMT_"),
]:
    values = {}
    text = (sdk / filename).read_text(encoding="latin1")
    for key, literal in re.findall(
        r"^\s*" + prefix + r"(\w+)\s*=\s*(MAKEFOURCC\([^)]+\)|\w+)", text, re.M
    ):
        if key in ("FORCE_UINT", "FORCE_DWORD", "UNKNOWN"):
            continue
        values[key] = (
            int.from_bytes("".join(re.findall(r"'(.)'", literal)).encode(), "little")
            if "(" in literal
            else int(literal, 0)
        )
    catalog[api] = values

root = ET.parse(vk)
values = {}
for x in root.findall(".//enums[@name='VkFormat']/enum") + root.findall(
    ".//enum[@extends='VkFormat']"
):
    if "alias" in x.attrib:
        continue
    if "value" in x.attrib:
        value = int(x.get("value"), 0)
    elif "offset" in x.attrib:
        ext = x.get("extnumber")
        if not ext:
            ext = next(
                e.get("number")
                for e in root.findall(".//extension")
                if x in e.findall(".//enum")
            )
        value = 1000000000 + (int(ext) - 1) * 1000 + int(x.get("offset"))
    else:
        continue
    values[x.get("name")[10:]] = value
catalog["Vulkan"] = {
    x.get("name")[10:]: values[x.get("name")[10:]] for x in root.find("formats")
}
catalog["GL"] = {
    x.get("name")[3:]: int(x.get("value"), 0)
    for x in ET.parse(gl).findall(".//enums/enum")
    if "InternalFormat" in x.get("group", "").split(",")
    or "SizedInternalFormat" in x.get("group", "").split(",")
}
catalog["Metal"] = {
    n: int(i)
    for n, i in re.findall(
        r"pub const (\w+): Self = Self\((\d+)\)", metal.read_text(encoding="utf8")
    )
    if n not in ("Invalid", "Unspecialized")
}
for api, items in catalog.items():
    print(api, len(items))
Path("formats.json").write_text(json.dumps(catalog, indent=2) + "\n", encoding="utf8")
