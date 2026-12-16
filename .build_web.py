from shutil import copyfile
from subprocess import check_output, CalledProcessError
import sys
import os
import platform
import subprocess
import re
import zlib

Import("env")

# Always keep MiBoxerCatalogAsset.h and RemoteStudioAsset.h synced from root JS sources
if os.path.exists("tools/pack_studio_assets.py"):
    subprocess.check_call([sys.executable, "tools/pack_studio_assets.py"])
os.environ["BROWSERSLIST_IGNORE_OLD_DATA"] = "1"

def is_tool(name):
    cmd = "where" if platform.system() == "Windows" else "which"
    try:
        check_output([cmd, name])
        return True
    except:
        return False

def build_web():
    if os.environ.get("ESPMH_SKIP_WEB_BUILD") == "1":
        print("[.build_web.py] Using freshly built web2 headers (ESPMH_SKIP_WEB_BUILD=1)")
        return
    if is_tool("npm"):
        os.chdir("web2")
        print("Attempting to build webpage...")
        try:
            if platform.system() == "Windows":
                print(check_output(["npm.cmd", "run", "build"]))
            else:
                print(check_output(["npm", "run", "build"]))
        except OSError as e:
            print("Encountered error OSError building webpage:", e)
            print("WARNING: Failed to build web package. Using pre-built page.")
        except CalledProcessError as e:
            print(e.output)
            print("Encountered error CalledProcessError building webpage:", e)
            print("WARNING: Failed to build web package. Using pre-built page.")
        except Exception as e:
            print("Encountered error", type(e).__name__, "building webpage:", e)
            print("WARNING: Failed to build web package. Using pre-built page.")
        finally:
            os.chdir("..")

def sync_web2_gz_headers():
    ver_root = os.path.join("web2", "dist", "versions")
    if not os.path.isdir(ver_root):
        return
    vers = sorted(os.listdir(ver_root), key=lambda d: os.path.getmtime(os.path.join(ver_root, d)))
    if not vers:
        return
    latest = os.path.join(ver_root, vers[-1])
    for src_name, dst_hdr in [
        ("index.html", os.path.join("dist", "index.html.gz.h")),
        ("bundle.js",  os.path.join("dist", "bundle.js.gz.h")),
        ("bundle.css", os.path.join("dist", "bundle.css.gz.h")),
    ]:
        full_src = os.path.join(latest, src_name)
        if os.path.isfile(full_src) and os.path.isfile(dst_hdr):
            old_hdr = open(dst_hdr, encoding="utf-8").read()
            m_len = re.search(r"const\s+\w+\s+(\w+_len)\s*=", old_hdr)
            m_arr = re.search(r"const\s+char\s+(\w+)\[\]\s*PROGMEM", old_hdr)
            if m_len and m_arr:
                gz = zlib.compress(open(full_src, "rb").read(), 9)
                rows = ["  " + ", ".join(f"0x{b:02x}" for b in gz[i:i+20]) + "," for i in range(0, len(gz), 20)]
                open(dst_hdr, "w", encoding="utf-8").write("\n".join([
                    "#pragma once", "#include <Arduino.h>",
                    f"const size_t {m_len.group(1)} = {len(gz)};",
                    f"const char {m_arr.group(1)}[] PROGMEM = {{", *rows, "};", ""
                ]))
                print(f"[.build_web.py] Synced {src_name} ({len(gz)} B gz) -> {dst_hdr}")

build_web()
# [FIXED] inline.js already writes hashed static const char *_filename[] + PROGMEM headers into dist/!
# sync_web2_gz_headers()
