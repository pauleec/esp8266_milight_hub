#!/usr/bin/env python3
import gzip
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

def find_esbuild() -> str | None:
    candidates = [
        ROOT / "web2" / "node_modules" / ".bin" / "esbuild.cmd",
        ROOT / "web2" / "node_modules" / ".bin" / "esbuild",
        ROOT / "node_modules" / ".bin" / "esbuild.cmd",
        ROOT / "node_modules" / ".bin" / "esbuild",
        ROOT.parent / "twincraft" / "node_modules" / ".bin" / "esbuild.cmd",
        ROOT.parent / "homebridge-gsh" / "node_modules" / ".bin" / "esbuild.cmd",
    ]
    for c in candidates:
        if c.exists():
            return str(c)
    return shutil.which("esbuild")

def minify_js_bytes(src_path: Path, strip_ha_hb_workbench: bool = False) -> bytes:
    raw = src_path.read_bytes()
    work_bytes = raw
    if strip_ha_hb_workbench:
        k_start = b"/* === MIBOXER_KINETIC_TILES_AND_GESTURE_FX_START === */"
        k_end = b"/* === MIBOXER_KINETIC_TILES_AND_GESTURE_FX_END === */"
        ks = work_bytes.find(k_start)
        ke = work_bytes.find(k_end)
        if ks >= 0 and ke > ks:
            work_bytes = work_bytes[:ks] + work_bytes[ke + len(k_end):]
        marker = b"// [CRYSTAL_SMART_DEVICE_PICKER_V1]"
        idx = work_bytes.find(marker)
        if idx < 0:
            idx = work_bytes.find(b"// [SMART_HOME_REMOTE_WORKBENCH_V1]")
        if idx > 0:
            work_bytes = work_bytes[:idx] + b"\n"
    esb = find_esbuild()
    if not esb:
        return work_bytes
    try:
        with tempfile.NamedTemporaryFile(suffix=".src.js", delete=False) as sf:
            sf.write(work_bytes)
            src_tmp = Path(sf.name)
        with tempfile.NamedTemporaryFile(suffix=".min.js", delete=False) as tf:
            out_tmp = Path(tf.name)
        cmd = [
            esb,
            str(src_tmp),
            "--minify",
            "--legal-comments=none",
            "--charset=utf8",
            f"--outfile={out_tmp}",
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        src_tmp.unlink(missing_ok=True)
        if res.returncode == 0 and out_tmp.exists() and out_tmp.stat().st_size > 0:
            minified = out_tmp.read_bytes()
            out_tmp.unlink(missing_ok=True)
            if len(minified) < len(work_bytes):
                return minified
        out_tmp.unlink(missing_ok=True)
    except Exception as exc:
        print(f"[pack_studio_assets] esbuild note on {src_path.name}: {exc}")
    return work_bytes

def pack_js(src_path: Path, header_path: Path, var_name: str, strip_ha_hb_workbench: bool = False):
    raw = src_path.read_bytes()
    payload = minify_js_bytes(src_path, strip_ha_hb_workbench=strip_ha_hb_workbench)
    gz = gzip.compress(payload, compresslevel=9, mtime=0)
    hex_lines = []
    for i in range(0, len(gz), 20):
        chunk = ", ".join(f"0x{b:02x}" for b in gz[i:i+20])
        hex_lines.append("  " + chunk + ",")
    header = (
        "#pragma once\n"
        "#include <Arduino.h>\n\n"
        f"const size_t {var_name}_len = {len(gz)};\n"
        f"const char {var_name}[] PROGMEM = {{\n"
        + "\n".join(hex_lines) +
        "\n};\n"
    )
    header_path.write_text(header, encoding="utf-8")
    print(f"Packed {src_path.name}: raw={len(raw)} B -> min={len(payload)} B -> gz={len(gz)} B => {header_path.name}")

if __name__ == "__main__":
    cat_js = ROOT / "miboxer_catalog.js"
    if cat_js.exists():
        pack_js(cat_js, ROOT / "lib" / "WebServer" / "MiBoxerCatalogAsset.h", "miboxer_catalog_js_gz")
    studio_js = ROOT / "remote_studio.js"
    if studio_js.exists():
        pack_js(studio_js, ROOT / "lib" / "WebServer" / "RemoteStudioAsset.h", "remote_studio_js_gz", strip_ha_hb_workbench=True)