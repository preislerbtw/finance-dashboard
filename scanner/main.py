"""
Serviço de leitura de recibos do finance-dashboard.

Recebe a foto de um recibo, manda para o Gemini (IA do Google que enxerga imagens,
usada aqui no plano gratuito) e devolve os dados organizados para o app preencher
o formulário. Nada é salvo aqui: quem salva a transação continua sendo o backend
em Express, depois que o usuário confere os dados.
"""
import json
import os

import jwt
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import errors, types
from pydantic import BaseModel, Field

load_dotenv()

JWT_SECRET = os.environ["JWT_SECRET"]  # o mesmo do backend em Express
MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
MAX_BYTES = 5 * 1024 * 1024
TIPOS_ACEITOS = {"image/jpeg", "image/png", "image/webp"}

app = FastAPI(title="finance-dashboard scanner")

# em produção o frontend chama este serviço pelo rewrite da Vercel (mesma origem),
# então o CORS só importa no desenvolvimento ou se você chamar direto
origens = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origens, allow_methods=["POST"], allow_headers=["Authorization"])

_client: genai.Client | None = None


def gemini() -> genai.Client:
    # criado só na primeira leitura, para o servidor subir mesmo sem a chave (útil nos testes)
    global _client
    if _client is None:
        _client = genai.Client()  # lê GEMINI_API_KEY do ambiente
    return _client


def usuario_atual(authorization: str = Header(default="")) -> str:
    """Valida o mesmo token JWT que o Express gera e devolve o id do usuário."""
    if not authorization.startswith("Bearer "):
        raise HTTPException(401, "Token ausente")
    try:
        payload = jwt.decode(authorization[7:], JWT_SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(401, "Token inválido ou expirado")
    return payload["sub"]


# Formato da resposta. O Gemini é obrigado a devolver exatamente isto (structured output).
class Item(BaseModel):
    descricao: str
    quantidade: float = 1
    valor_centavos: int = Field(description="Valor total do item em centavos. R$ 4,50 vira 450.")


class Recibo(BaseModel):
    e_recibo: bool = Field(description="false se a imagem não for um recibo, nota ou cupom de compra.")
    estabelecimento: str | None = Field(description="Nome da loja, como aparece no recibo.")
    data: str | None = Field(description="Data da compra no formato AAAA-MM-DD.")
    total_centavos: int | None = Field(description="Valor total pago, em centavos. R$ 45,90 vira 4590.")
    itens: list[Item]
    categoria: str | None = Field(description="Uma das categorias informadas, escrita igual, ou null.")


def montar_pedido(categorias: list[str]) -> str:
    lista = ", ".join(categorias) if categorias else "(nenhuma)"
    return (
        "Leia este recibo brasileiro e extraia os dados.\n"
        "- Valores sempre em centavos (inteiros).\n"
        "- O total é o valor efetivamente pago, já com descontos.\n"
        "- Se não conseguir ler um campo com segurança, use null. Nunca invente valores.\n"
        f"- Categorias possíveis: {lista}. Escolha a melhor ou null."
    )


@app.get("/scan/health")
def health():
    return {"ok": True}


@app.post("/scan/receipt")
async def ler_recibo(
    foto: UploadFile = File(...),
    categorias: str = Form("[]"),  # nomes das categorias de despesa do usuário, em JSON
    _user: str = Depends(usuario_atual),
):
    if foto.content_type not in TIPOS_ACEITOS:
        raise HTTPException(415, "Envie uma imagem JPG, PNG ou WEBP")
    imagem = await foto.read()
    if len(imagem) > MAX_BYTES:
        raise HTTPException(413, "A imagem passou de 5 MB")

    try:
        nomes = [str(c) for c in json.loads(categorias)][:50]
    except (json.JSONDecodeError, TypeError):
        nomes = []

    try:
        resposta = gemini().models.generate_content(
            model=MODEL,
            contents=[
                types.Part.from_bytes(data=imagem, mime_type=foto.content_type),
                montar_pedido(nomes),
            ],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=Recibo,
                temperature=0,
            ),
        )
    except errors.APIError as e:
        if e.code == 429:
            raise HTTPException(429, "Limite gratuito de leituras atingido, tente de novo mais tarde")
        raise HTTPException(502, "Não consegui falar com a IA agora, tente de novo")

    dados = resposta.parsed
    if not isinstance(dados, Recibo):
        raise HTTPException(422, "Não consegui ler o recibo, tente outra foto")
    if not dados.e_recibo:
        raise HTTPException(422, "Essa imagem não parece ser um recibo")

    return {
        "estabelecimento": dados.estabelecimento,
        "data": dados.data,
        "totalCentavos": dados.total_centavos,
        # a IA só pode sugerir categorias que o usuário realmente tem
        "categoria": dados.categoria if dados.categoria in nomes else None,
        "itens": [
            {"descricao": i.descricao, "quantidade": i.quantidade, "valorCentavos": i.valor_centavos}
            for i in dados.itens
        ],
    }