from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from models.schemas import BiasRiskCharter
import os

class CharterService:
    def __init__(self, output_dir: str = "charters"):
        self.output_dir = output_dir
        if not os.path.exists(output_dir):
            os.makedirs(output_dir)

    def generate_pdf(self, charter: BiasRiskCharter) -> str:
        filename = f"charter_{charter.charter_id}.pdf"
        filepath = os.path.join(self.output_dir, filename)
        
        c = canvas.Canvas(filepath, pagesize=letter)
        c.setFont("Helvetica-Bold", 16)
        c.drawString(100, 750, "FairLens Bias Risk Charter")
        
        c.setFont("Helvetica", 12)
        c.drawString(100, 730, f"Charter ID: {charter.charter_id}")
        c.drawString(100, 715, f"Domain: {charter.domain}")
        c.drawString(100, 700, f"Objective: {charter.objective}")
        
        c.drawString(100, 670, "At-Risk Groups:")
        y = 655
        for group in charter.at_risk_groups:
            c.drawString(120, y, f"- {group}")
            y -= 15
            
        c.drawString(100, y-20, f"Risk Score: {charter.risk_score}")
        c.drawString(100, y-35, f"Gate Decision: {charter.gate_decision}")
        
        c.save()
        return filepath
