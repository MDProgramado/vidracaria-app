import pdfplumber
import os

base = r'c:\Users\11\OneDrive\Documentos\REPOSITORIOS\PROJETOS PESSOAIS\system_vidracaria'

pdfs = [
    ('DOCUMENTO DE ESPECIFICAÇÃO DE REQUISITOS DE SOFTWARE.pdf', 'req_extracted.txt'),
    ('HISTÓRIAS DE USUÁRIO - Sistema para Vidraceiro .pdf', 'hu_extracted.txt'),
    ('_WIREFRAME DESCRITIVO DAS TELAS PRINCIPAIS.pdf', 'wireframe_extracted.txt'),
]

for pdf_name, out_name in pdfs:
    pdf_path = os.path.join(base, pdf_name)
    out_path = os.path.join(base, out_name)
    print(f"Extracting {pdf_name}...")
    try:
        pdf = pdfplumber.open(pdf_path)
        pages = []
        for i, page in enumerate(pdf.pages):
            text = page.extract_text()
            if text:
                pages.append(f"--- PAGE {i+1} ---\n{text}")
            else:
                pages.append(f"--- PAGE {i+1} ---\n[empty]")
        pdf.close()
        with open(out_path, 'w', encoding='utf-8') as f:
            f.write('\n'.join(pages))
        print(f"  -> Saved to {out_name} ({len(pages)} pages)")
    except Exception as e:
        print(f"  -> ERROR: {e}")

print("Done!")
