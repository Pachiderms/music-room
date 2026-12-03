# Récepteur SMTP minimal : écrit chaque message reçu dans mail.txt (test local uniquement).
import socketserver, sys
OUT = sys.argv[2]
class H(socketserver.StreamRequestHandler):
    def handle(self):
        w = lambda s: self.wfile.write((s + "\r\n").encode())
        w("220 sink"); data = False; buf = []
        for raw in self.rfile:
            line = raw.decode(errors="replace").rstrip("\r\n")
            if data:
                if line == ".":
                    open(OUT, "a").write("\n".join(buf) + "\n=====\n"); buf = []; data = False; w("250 ok")
                else: buf.append(line)
                continue
            cmd = line.upper()
            if cmd.startswith("EHLO") or cmd.startswith("HELO"): w("250 sink")
            elif cmd.startswith("DATA"): data = True; w("354 go")
            elif cmd.startswith("QUIT"): w("221 bye"); break
            else: w("250 ok")
socketserver.ThreadingTCPServer.allow_reuse_address = True
socketserver.ThreadingTCPServer(("127.0.0.1", int(sys.argv[1])), H).serve_forever()
