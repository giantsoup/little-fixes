#!/bin/sh
# Bake and pack some gadgets of the cast, then photograph the packed result: ./run.sh owl lantern
cd "$(dirname "$0")" || exit 1
nice .venv/bin/python cast.py bake "$@" >out/cast-bake.log 2>&1 || { grep -B8 Error out/cast-bake.log; exit 1; }
grep "WARNING\|TRIS\|bounds" out/cast-bake.log
nice .venv/bin/python pack.py "$@" >out/cast-pack.log 2>&1 || { tail out/cast-pack.log; exit 1; }
grep " triangles\|quality" out/cast-pack.log
nice .venv/bin/python cast.py sheet "$@" >out/cast-sheet.log 2>&1; tail -1 out/cast-sheet.log
