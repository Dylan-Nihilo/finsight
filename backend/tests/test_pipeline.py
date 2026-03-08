from app.services.pipeline import ProcessingPipeline


def test_detect_company():
    pipeline = ProcessingPipeline.__new__(ProcessingPipeline)
    assert pipeline._detect_company("山东黄金2024年度报告.pdf") == "山东黄金"
    assert pipeline._detect_company("科大讯飞2024年度报告.pdf") == "科大讯飞"


def test_detect_year():
    pipeline = ProcessingPipeline.__new__(ProcessingPipeline)
    assert pipeline._detect_year("山东黄金2024年度报告.pdf") == 2024
    assert pipeline._detect_year("科大讯飞2024年度报告.pdf") == 2024
