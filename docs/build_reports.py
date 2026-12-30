#!/usr/bin/env python3
"""Builds both PDF reports from their HTML templates.

Edit docs/a3/report.template.html or docs/midterm/report.template.html, then run:
    python3 docs/build_reports.py            (both reports)
    python3 docs/build_reports.py midterm    (only one: a3 or midterm)
Needs Google Chrome or Chromium. The PDFs are written to docs/... and to the repository root.
"""
import html, json, re, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent

# Title and business question of every Midterm query; the code comes from queries/midterm/.
QUERIES = {
    'q01': ('Q01 — Operation 2: Submit an assignment (<code>insertOne</code>)',
            'Student STU-2023-00101 submits the CS-107 essay. How is it stored so that it is never lost? One self-contained document is inserted, then the submission counter of the assignment grows by one.'),
    'q02': ('Q02 — Operation 8: Three students enrol in HUM-105 (<code>insertMany</code> + <code>$inc</code>)',
            'Three students enrol in HUM-105 (Sociology). All three enrollments are inserted with one command and the counter of active students grows by three.'),
    'q03': ('Q03 — Operation 1: Student dashboard (one <code>find</code> on <code>enrollments</code>)',
            'What are the active courses of student STU-2023-00101 with progress, current grade and the two latest grades? The course title and the grades are already in the row, so no join is needed.'),
    'q04': ('Q04 — Operation 3: Grading queue (embedded field, <code>$lte</code>)',
            'Which submissions of "Course Project: Proposal — CS-101" have waited for a grade for a week or longer, oldest first? The filter uses the embedded field <code>assignment._id</code>; the index gives both the filter and the order.'),
    'q05': ('Q05 — Operation 6: Course catalogue with logical operators',
            'Which published, rated courses of Computer Science or Mathematics (or any course worth more than 5 credits) have at least 4 credits? Best rating first, top 8.'),
    'q06': ('Q06 — Operation 7: Course roster with <code>$lookup</code>',
            'Who is actively enrolled in CS-101, and what are their e-mail and group? These two fields are not copied into the enrollment, so <code>$lookup</code> follows <code>student._id</code>. The query also checks that the copied name is correct.'),
    'q07': ('Q07 — Operation 5: Grade a submission (<code>$set</code>, <code>$inc</code>, bounded <code>$push</code>)',
            'An instructor grades the late CS-101 lab of Meruyert Dautova with 47/50. The grade is written first, in one atomic update. Then the dashboard card and the assignment average are recomputed from the graded submissions.'),
    'q08': ('Q08 — Operation 11: Rename CS-101 and update every copy',
            'The department renames CS-101 to "Introduction to Database Systems". The new title must appear in the course and in every copy: assignments, enrollments and submissions.'),
    'q09': ('Q09 — Operation 8: Cancel an enrollment (delete)',
            'Student STU-2023-00101 cancels the HUM-105 enrollment made in q02 on the same day. Nothing was submitted yet, so the document is deleted and the counter goes down by one. Later drops keep the row with status "dropped".'),
    'q10': ('Q10 — Operation 10: Submission history (reference, sort + limit)',
            'What are the ten latest submissions of student STU-2023-00101, newest first? The query follows <code>student._id</code>; the assignment title and course code are already in each submission.'),
}


def compact(value, indent=0, threshold=190):
    """JSON with short objects kept on one line, so that the samples stay readable."""
    one = json.dumps(value, ensure_ascii=False, separators=(', ', ': '))
    if not isinstance(value, (dict, list)) or len(one) + indent * 2 <= threshold:
        return one
    pad, end = ' ' * (indent + 1), ' ' * indent
    if isinstance(value, dict):
        items = [f'{pad}"{k}": {compact(v, indent + 1, threshold)}' for k, v in value.items()]
        return '{\n' + ',\n'.join(items) + '\n' + end + '}'
    return '[\n' + ',\n'.join(pad + compact(v, indent + 1, threshold) for v in value) + '\n' + end + ']'


def fill_a3(text):
    # Fields that were added only in the Midterm are not shown in the Assignment 3 samples.
    later = {'courses': 'schemaVersion', 'assignments': 'schemaVersion', 'submissions': 'schemaVersion',
             'students': 'group', 'announcements': 'pinned'}
    for name in re.findall(r'\{\{SAMPLE_(\w+)\}\}', text):
        doc = json.loads((REPO / f'data/samples/{name}.json').read_text(encoding='utf-8'))
        doc.pop(later.get(name), None)
        text = text.replace('{{SAMPLE_%s}}' % name, html.escape(compact(doc)))
    return text


def fill_midterm(text):
    for qid, (title, question) in QUERIES.items():
        path = next((REPO / 'queries/midterm').glob(f'{qid}_*.js'))
        # The comment block at the top of the file repeats the business question.
        code = re.sub(r'\A(?://.*\n|\s*\n)+', '', path.read_text(encoding='utf-8')).strip()
        text = text.replace(f'<!--QBLOCK:{qid}-->',
            f'<div class="qblock">\n<div class="avoid"><h3>{title}</h3>\n<p class="qtext"><b>Business question.</b> {question}</p>\n'
            f'<pre>{html.escape(code)}</pre></div>\n<img class="shot" src="screenshots/{qid}.png" alt="Result of {qid}">\n</div>')
    return text


REPORTS = {
    'a3': (fill_a3, 'A3_Kudaibergenuly_Ziyadinkhan_SE-2501.pdf'),
    'midterm': (fill_midterm, 'Midterm_Kudaibergenuly_Utegen_SE-2501.pdf'),
}


def build(name):
    fill, pdf_name = REPORTS[name]
    folder = REPO / 'docs' / name
    text = fill((folder / 'report.template.html').read_text(encoding='utf-8'))
    assert '{{SAMPLE_' not in text and '<!--QBLOCK:' not in text, 'a placeholder was not filled'
    page, pdf = folder / 'report.html', folder / pdf_name
    page.write_text(text, encoding='utf-8')
    chrome = next((c for c in ('google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser') if shutil.which(c)), None)
    if not chrome:
        sys.exit('Google Chrome or Chromium is needed to print the PDF')
    pdf.unlink(missing_ok=True)
    subprocess.run([chrome, '--headless=new', '--no-sandbox', '--disable-gpu', '--no-pdf-header-footer',
                    f'--print-to-pdf={pdf}', page.as_uri()], check=True, capture_output=True, timeout=90)
    shutil.copy(pdf, REPO / pdf_name)
    return f'{name}: {pdf_name} written'


if __name__ == '__main__':
    names = sys.argv[1:] or list(REPORTS)
    with ThreadPoolExecutor() as pool:
        for line in pool.map(build, names):
            print(line)
