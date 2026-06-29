import unittest
import sys
from fastapi.testclient import TestClient

# Ensure backend folder is in PATH
sys.path.append("./backend")
from main import app, validate_csi, validate_cesmm4

class TestNetZeroLCA(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_validation_logic(self):
        # CSI MasterFormat test
        self.assertTrue(validate_csi("03 30 00"))
        self.assertTrue(validate_csi("03-20-00"))
        self.assertTrue(validate_csi("051200"))
        self.assertFalse(validate_csi("03300"))  # too short
        
        # CESMM4 test
        self.assertTrue(validate_cesmm4("F 5 1"))
        self.assertTrue(validate_cesmm4("G11"))
        self.assertTrue(validate_cesmm4("H31"))
        self.assertFalse(validate_cesmm4("123"))  # no class letter

    def test_health_endpoint(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "healthy")

    def test_concrete_optimization(self):
        # Concrete optimize payload
        payload = {
            "project_type": "building",
            "mix_category": "concrete",
            "ambient_temp": 45.0,
            "humidity": 15.0,
            "pour_volume": 120.0,
            "placement_time": "Day",
            "cement_blend": "OPC",
            "recycled_aggregate_ratio": 0.20,
            "carbon_curing": True,
            "plant_type_concrete": "wet"
        }
        response = self.client.post("/api/execution/optimize", json=payload)
        self.assertEqual(response.status_code, 200)
        data = response.json()
        
        self.assertEqual(data["mix_category"], "concrete")
        res = data["concrete_results"]
        self.assertEqual(res["thermal_cracking_risk"], "High")
        self.assertEqual(res["plastic_shrinkage_risk"], "High")
        self.assertTrue(res["ice_required_kg_per_m3"] > 0)
        self.assertEqual(len(res["hourly_profile"]), 24)
        
        # Carbon comparison
        comp = data["carbon_comparison"]
        self.assertTrue(comp["ipcc"]["baseline"] > comp["ipcc"]["optimized"])
        self.assertTrue(comp["greet"]["baseline"] > comp["greet"]["optimized"])

    def test_asphalt_optimization(self):
        # Asphalt optimize payload
        payload = {
            "project_type": "pavement",
            "mix_category": "asphalt",
            "ambient_temp": 30.0,
            "humidity": 60.0,
            "lay_temp": 150.0,
            "wind_speed": 10.0,
            "asphalt_type": "WMA",
            "rap_ratio": 0.30,
            "plant_type_asphalt": "drum",
            "wma_tech": "foaming"
        }
        response = self.client.post("/api/execution/optimize", json=payload)
        self.assertEqual(response.status_code, 200)
        data = response.json()
        
        self.assertEqual(data["mix_category"], "asphalt")
        res = data["asphalt_results"]
        self.assertTrue(res["compaction_window_minutes"] > 0)
        self.assertTrue(len(res["cooling_profile"]) > 0)
        
        # Carbon comparison
        comp = data["carbon_comparison"]
        self.assertTrue(comp["ipcc"]["baseline"] > comp["ipcc"]["optimized"])

    def test_geotech_optimization(self):
        # Geotech soil stabilization & dewatering
        payload = {
            "project_type": "pavement",
            "mix_category": "geotech",
            "ambient_temp": 35.0,
            "humidity": 50.0,
            "stabilization_depth": 0.3,
            "stabilization_area": 2000.0,
            "stabilization_type": "geogrid",
            "dewatering_power_kw": 22.0,
            "dewatering_duration_days": 10.0,
            "dewatering_energy_source": "electric"
        }
        response = self.client.post("/api/execution/optimize", json=payload)
        self.assertEqual(response.status_code, 200)
        data = response.json()
        
        self.assertEqual(data["mix_category"], "geotech")
        res = data["geotech_results"]
        self.assertTrue(res["soil_mass_tonnes"] > 0)
        self.assertEqual(res["binder_required_tonnes"], 0.0) # geogrid eliminates binders
        self.assertTrue(res["geogrid_sheets_required"] > 0)
        
        # Carbon comparison
        comp = data["carbon_comparison"]
        self.assertTrue(comp["ipcc"]["baseline"] > comp["ipcc"]["optimized"])

    def test_compliance_report(self):
        payload = {
            "project_id": "proj_12345",
            "project_type": "building",
            "location": "dubai",
            "items": [
                {
                    "material": "concrete",
                    "quantity": 1000.0,
                    "unit": "m3",
                    "baseline_rate": 300.0,
                    "optimized_rate": 294.0,
                    "baseline_carbon_ipcc": 350000.0,
                    "optimized_carbon_ipcc": 112000.0,
                    "baseline_carbon_greet": 413000.0,
                    "optimized_carbon_greet": 132000.0,
                    "baseline_carbon_defra": 402500.0,
                    "optimized_carbon_defra": 128800.0,
                    "substituted": True
                },
                {
                    "material": "rebar_steel",
                    "quantity": 80000.0,
                    "unit": "kg",
                    "baseline_rate": 3.0,
                    "optimized_rate": 3.15,
                    "baseline_carbon_ipcc": 176000.0,
                    "optimized_carbon_ipcc": 56000.0,
                    "baseline_carbon_greet": 214400.0,
                    "optimized_carbon_greet": 68000.0,
                    "baseline_carbon_defra": 196800.0,
                    "optimized_carbon_defra": 62400.0,
                    "substituted": True
                }
            ],
            "concrete_volume": 1000.0,
            "concrete_blend": "70_GGBS",
            "concrete_optimized": True,
            "gfrp_selected": True
        }
        response = self.client.post("/api/compliance/report", json=payload)
        self.assertEqual(response.status_code, 200)
        data = response.json()
        
        # Verify multi-model carbon structures
        self.assertIn("carbon_ipcc", data)
        self.assertIn("carbon_greet", data)
        self.assertIn("carbon_defra", data)
        self.assertTrue(data["carbon_ipcc"]["saved"] > 0)
        self.assertTrue(data["carbon_greet"]["saved"] > 0)
        self.assertTrue(data["carbon_defra"]["saved"] > 0)
        self.assertTrue(data["carbon_ipcc"]["pct"] > 30.0)
        
        # Verify LCC projections at Year 50
        self.assertEqual(len(data["lcc_projection"]), 51)
        year_50_data = data["lcc_projection"][50]
        self.assertTrue(year_50_data["baseline_cumulative"] > year_50_data["optimized_cumulative"])
        self.assertTrue(data["payback_year"] < 50)

    def test_database_and_projects(self):
        # 1. Database config status
        response = self.client.get("/api/database/config")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIn("firebase_active", data)
        
        # 2. Curated news
        news_resp = self.client.get("/api/news")
        self.assertEqual(news_resp.status_code, 200)
        self.assertTrue(len(news_resp.json()) > 0)

        # 3. Create project with updated type/location fields
        proj_payload = {
            "name": "Highway Overpass Phase 2",
            "location": "abu_dhabi",
            "project_type": "bridge",
            "standard": "CESMM4",
            "status": "Active",
            "baseline_cost": 8500000.0,
            "optimized_cost": 8300000.0,
            "baseline_carbon": 340000.0,
            "optimized_carbon": 190000.0,
            "carbon_saved": 150000.0
        }
        create_resp = self.client.post("/api/projects", json=proj_payload)
        self.assertEqual(create_resp.status_code, 200)
        proj_data = create_resp.json()
        self.assertEqual(proj_data["name"], "Highway Overpass Phase 2")
        self.assertEqual(proj_data["project_type"], "bridge")
        self.assertTrue(proj_data["id"].startswith("proj_"))
        
        # 4. Get list and assert
        list_resp = self.client.get("/api/projects")
        self.assertEqual(list_resp.status_code, 200)
        self.assertTrue(any(p["id"] == proj_data["id"] for p in list_resp.json()))
        
        # 5. Delete and verify
        del_resp = self.client.delete(f"/api/projects/{proj_data['id']}")
        self.assertEqual(del_resp.status_code, 200)
        
        list_resp_after = self.client.get("/api/projects")
        self.assertFalse(any(p["id"] == proj_data["id"] for p in list_resp_after.json()))

    def test_epd_registry(self):
        # 1. Get default EPD list
        response = self.client.get("/api/epds")
        self.assertEqual(response.status_code, 200)
        epds = response.json()
        self.assertTrue(len(epds) > 0)
        self.assertEqual(epds[0]["material_key"], "concrete")

        # 2. Create custom EPD
        epd_payload = {
            "material_key": "gfrp_rebar",
            "name": "Schöck Combar GFRP",
            "manufacturer": "Schöck Bauteile GmbH",
            "registration_code": "EPD-SCHOCK-COMBAR",
            "location": "Global",
            "unit": "kg",
            "gwp_ipcc": 1.15,
            "gwp_greet": 1.30,
            "gwp_defra": 1.25,
            "credit_alignment": "LEED EPD Option 1",
            "standards": "ISO 14025, EN 15804",
            "pdf_link": "https://www.schoeck.com/epd"
        }
        create_resp = self.client.post("/api/epds", json=epd_payload)
        self.assertEqual(create_resp.status_code, 200)
        new_epd = create_resp.json()
        self.assertEqual(new_epd["name"], "Schöck Combar GFRP")
        self.assertTrue(new_epd["id"].startswith("epd_user_"))

        # 3. Search EPDs
        search_resp = self.client.get("/api/epds/search?q=Sch%C3%B6ck")
        self.assertEqual(search_resp.status_code, 200)
        results = search_resp.json()
        self.assertTrue(any(e["id"] == new_epd["id"] for e in results))

    def test_timeline_and_scurve_endpoints(self):
        # 1. Post timeline activities
        timeline_payload = {
            "activities": [
                {
                    "id": "act_1",
                    "name": "Substructure piling",
                    "start_date": "2026-07-01",
                    "end_date": "2026-07-28",
                    "associated_item_ids": ["dummy_item_1"]
                }
            ]
        }
        resp = self.client.post("/api/projects/sandbox/timeline", json=timeline_payload)
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()["status"], "success")

        # 2. Get timeline report
        report_resp = self.client.get("/api/projects/sandbox/timeline/report")
        self.assertEqual(report_resp.status_code, 200)
        data = report_resp.json()
        self.assertTrue("s_curve" in data)
        self.assertTrue(len(data["s_curve"]) > 0)
        self.assertTrue("reports" in data)

    def test_fidic_variation_proposal(self):
        # 1. Create a dummy project session
        proj_payload = {
            "name": "Notice Project",
            "location": "dubai",
            "project_type": "building",
            "standard": "CSI",
            "status": "planned",
            "baseline_cost": 1000.0,
            "optimized_cost": 900.0,
            "baseline_carbon": 50.0,
            "optimized_carbon": 40.0,
            "carbon_saved": 10.0
        }
        proj_resp = self.client.post("/api/projects", json=proj_payload)
        self.assertEqual(proj_resp.status_code, 200)
        proj_id = proj_resp.json()["id"]

        # 2. Save items (one OPC, one GGBS/optimized)
        items_payload = {
            "items": [
                {
                    "id": "item_1",
                    "code": "03 30 00",
                    "description": "C40 Concrete Pour",
                    "material": "concrete",
                    "quantity": 100.0,
                    "unit": "m3",
                    "baseline_rate": 350.0,
                    "optimized_rate": 320.0,
                    "baseline_amount": 35000.0,
                    "optimized_amount": 32000.0,
                    "baseline_carbon": 38000.0,
                    "optimized_carbon": 12000.0,
                    "baseline_carbon_ipcc": 38000.0,
                    "optimized_carbon_ipcc": 12000.0,
                    "baseline_carbon_greet": 42000.0,
                    "optimized_carbon_greet": 14000.0,
                    "baseline_carbon_defra": 41000.0,
                    "optimized_carbon_defra": 13000.0,
                    "substituted": True,
                    "risk_level": "Low",
                    "risk_explanation": "Low risk substitution",
                    "code_valid": True
                }
            ],
            "execution": {
                "project_type": "building",
                "mix_category": "concrete",
                "ambient_temp": 38.0,
                "humidity": 35.0,
                "pour_volume": 100.0,
                "placement_time": "Day",
                "cement_blend": "70_GGBS",
                "recycled_aggregate_ratio": 0.0,
                "carbon_curing": False,
                "plant_type_concrete": "dry",
                "cement_kg": 120,
                "ggbs_kg": 260,
                "fly_ash_kg": 0,
                "silica_fume_kg": 0,
                "water_kg": 165,
                "coarse_aggregate_kg": 1100,
                "fine_aggregate_kg": 700,
                "admixture_kg": 4.0,
                "co2_mineralized_kg": 0.0,
                "use_custom_mix": True,
                "lay_temp": 150.0,
                "asphalt_type": "HMA",
                "rap_ratio": 0.0,
                "stabilization_depth": 0.3,
                "stabilization_area": 1000.0,
                "stabilization_type": "lime",
                "dewatering_power_kw": 15.0,
                "dewatering_duration_days": 14.0,
                "dewatering_energy_source": "diesel"
            }
        }
        save_resp = self.client.post(f"/api/projects/{proj_id}/data", json=items_payload)
        self.assertEqual(save_resp.status_code, 200)

        # 3. Generate FIDIC Variation notice
        claim_payload = {
            "project_id": proj_id,
            "item_id": "item_1",
            "fidic_edition": "1999",
            "clause_reference": "Clause 13.2",
            "contractor_notes": "Value engineering substitution"
        }
        claim_resp = self.client.post("/api/compliance/fidic-variation", json=claim_payload)
        self.assertEqual(claim_resp.status_code, 200)
        data = claim_resp.json()
        self.assertEqual(data["item_id"], "item_1")
        self.assertEqual(data["gwp_saved_tonnes"], 26.0) # (38000 - 12000)/1000
        self.assertEqual(data["capex_saving_aed"], 3000.0) # (35000 - 32000)
        self.assertTrue("NOTICE OF CONTRACT VARIATION" in data["proposal_text"])

    def test_epd_pdf_upload_endpoint(self):
        # 1. Create a mock EPD PDF in memory using fitz
        import fitz
        doc = fitz.open()
        page = doc.new_page()
        page.insert_text((50, 50), "Manufacturer: Emirates Steel. EPD Registration number: S-P-09999.")
        page.insert_text((50, 70), "Declared unit: 1 kg. ISO 14025, EN 15804. GWP: 1.45")
        pdf_bytes = doc.write()
        doc.close()

        # 2. Upload EPD PDF to endpoint
        files = {"file": ("test_epd.pdf", pdf_bytes, "application/pdf")}
        resp = self.client.post("/api/epds/upload-pdf?project_id=sandbox", files=files)
        self.assertEqual(resp.status_code, 200)
        
        data = resp.json()
        self.assertEqual(data["status"], "success")
        self.assertEqual(data["epd"]["manufacturer"], "Emirates Steel")
        self.assertEqual(data["epd"]["registration_code"], "S-P-09999")
        self.assertEqual(data["epd"]["unit"], "kg")
        self.assertEqual(data["epd"]["gwp_ipcc"], 1.45)

if __name__ == "__main__":
    unittest.main()
