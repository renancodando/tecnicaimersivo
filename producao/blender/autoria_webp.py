# RNCWEB · metadados XMP inseridos sem recomprimir os mapas de oclusão.
from pathlib import Path
from struct import pack


def identificar_webp(arquivo, largura, altura):
    caminho = Path(arquivo)
    dados = caminho.read_bytes()
    if dados[:4] != b'RIFF' or dados[8:12] != b'WEBP':
        raise ValueError('O mapa exportado deve estar no formato WebP.')
    conteudo = dados[12:]
    # O bake produz imagens RGB opacas. VP8X sinaliza o bloco de metadados.
    if conteudo[:4] == b'VP8X':
        if conteudo[8] & 4:
            raise ValueError('O mapa exportado já possui um bloco XMP.')
        conteudo = conteudo[:8] + bytes([conteudo[8] | 4]) + conteudo[9:]
    else:
        medidas = (largura - 1).to_bytes(3, 'little') + (altura - 1).to_bytes(3, 'little')
        conteudo = b'VP8X' + pack('<I', 10) + bytes([4, 0, 0, 0]) + medidas + conteudo
    xmp = (b'<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">'
           b'<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:creator><rdf:Seq>'
           b'<rdf:li>RNCWEB</rdf:li></rdf:Seq></dc:creator></rdf:Description></rdf:RDF></x:xmpmeta>')
    bloco = b'WEBP' + conteudo + b'XMP ' + pack('<I', len(xmp)) + xmp + bytes(len(xmp) % 2)
    caminho.write_bytes(b'RIFF' + pack('<I', len(bloco)) + bloco)
