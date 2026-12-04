"""Crea la clave de subida de Android (una sola vez) y la guarda como secretos de GitHub.

Uso (desde la carpeta del proyecto):   python tools/crear-clave-android.py
Prueba sin tocar GitHub:                python tools/crear-clave-android.py --prueba

- La contraseña se pide oculta y nunca se muestra ni se escribe en el repo.
- La clave se guarda en Documentos/3678-firma-android/upload.p12 (fuera del proyecto).
- GUARDA ESE ARCHIVO Y LA CONTRASEÑA EN TU GESTOR DE CONTRASEÑAS. Si se pierden, Google Play permite
  pedir un cambio de clave de subida, pero tarda días.
"""
import base64
import datetime
import getpass
import os
import subprocess
import sys
import tempfile

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.serialization import pkcs12
from cryptography.x509.oid import NameOID

REPO = "pgmai-png/3678"
ALIAS = b"p3678"


def pedir_password() -> str:
    while True:
        a = getpass.getpass("Contraseña nueva para la clave (mínimo 12 caracteres): ")
        if len(a) < 12:
            print("Demasiado corta.")
            continue
        if getpass.getpass("Repítela: ") != a:
            print("No coinciden.")
            continue
        return a


def crear_p12(password: str) -> bytes:
    key = rsa.generate_private_key(public_exponent=65537, key_size=4096)
    name = x509.Name([
        x509.NameAttribute(NameOID.COMMON_NAME, "3678%"),
        x509.NameAttribute(NameOID.ORGANIZATION_NAME, "3678"),
        x509.NameAttribute(NameOID.COUNTRY_NAME, "ES"),
    ])
    now = datetime.datetime.now(datetime.timezone.utc)
    cert = (x509.CertificateBuilder()
            .subject_name(name).issuer_name(name).public_key(key.public_key())
            .serial_number(x509.random_serial_number())
            .not_valid_before(now - datetime.timedelta(days=1))
            .not_valid_after(now + datetime.timedelta(days=365 * 30))   # Play exige validez hasta después de 2033
            .sign(key, hashes.SHA256()))
    return pkcs12.serialize_key_and_certificates(
        ALIAS, key, cert, None, serialization.BestAvailableEncryption(password.encode()))


def gh_secret(nombre: str, valor: str, token: str) -> None:
    env = dict(os.environ, GH_TOKEN=token)
    r = subprocess.run(["gh", "secret", "set", nombre, "--repo", REPO], input=valor.encode(),
                       env=env, capture_output=True)
    if r.returncode != 0:
        sys.exit(f"No se pudo guardar el secreto {nombre}: {r.stderr.decode(errors='ignore').strip()}")


def main() -> None:
    prueba = "--prueba" in sys.argv
    destino_dir = tempfile.mkdtemp() if prueba else os.path.join(os.path.expanduser("~"), "Documents", "3678-firma-android")
    destino = os.path.join(destino_dir, "upload.p12")
    if os.path.exists(destino):
        sys.exit(f"Ya existe {destino}. No la sobrescribo: si la pierdes, no podrás actualizar la app en Play.")

    password = "prueba-solo-local-123" if prueba else pedir_password()
    data = crear_p12(password)
    # Comprobación: se vuelve a abrir con la contraseña
    k, c, _ = pkcs12.load_key_and_certificates(data, password.encode())
    assert k is not None and c is not None

    os.makedirs(destino_dir, exist_ok=True)
    with open(destino, "wb") as f:
        f.write(data)
    print(f"Clave creada en: {destino}")

    if prueba:
        print("Modo prueba: no se ha tocado GitHub.")
        return

    token = subprocess.run(["gh", "auth", "token", "-u", "pgmai-png"], capture_output=True, text=True).stdout.strip()
    if not token:
        sys.exit("No hay sesión de gh para la cuenta pgmai-png. Ejecuta: gh auth login")
    gh_secret("KEYSTORE_B64", base64.b64encode(data).decode(), token)
    gh_secret("KEYSTORE_PASS", password, token)
    print("Secretos KEYSTORE_B64 y KEYSTORE_PASS guardados en GitHub.")
    print("Ahora guarda upload.p12 y la contraseña en tu gestor de contraseñas.")


if __name__ == "__main__":
    main()
