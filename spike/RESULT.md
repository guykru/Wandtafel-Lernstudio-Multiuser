# Probelauf 28.11.2026
- Artifact slug: 3f8ccbf5-6b8b-4b33-9ed9-f66226036b07
- Geplanter Task schreibt in die DB: JA (über Werkzeug «ArtifactData» get/set/update/query/batch, per ToolSearch ladbar; nicht db_get/db_write)
- Websuche im Task: JA. Direkter Seitenabruf: nur über Subagent «web-fetch».
- Text-Asset per read_asset lesbar (diese Sitzung): JA. Im Task ungeprüft -> grosse Texte gehen sicherheitshalber in queueText/{id}_{n} zu je 20000 Zeichen.
- Freigabe-Einstellung des Tasks: automatisch (permission_mode auto).
