# -*- coding: utf-8 -*-
"""把 `docs/刷题资料库/` 里的 Markdown 题库导成应用 JSON。

源文件（每个文件含若干「## 日期 #N」题组，每组 15 题 + 答案表）：
    【总集·N5】词汇语法选择.md
    【总集·N4】词汇语法选择.md
    【总集·N3】词汇语法选择.md
    【总集·N2】词汇语法选择.md

输出：codes/web/src/content/japanese/exercise/choice-n{5,4,3,2}.json

格式（见 docs/2026-09-15-todo-list.md 第五节）：
    { id, type: "choice", level, question, options[4], answer: 0..3, explanation: "" }

约定：
- ID 为 `ex-n5-001` 形式；现有 `ex-001..010` 保持不变，脚本不覆盖 exercises.json
- 新题没有解析，`explanation` 一律留空；前端在空字符串时不渲染解析行
- 脚本可重复运行（幂等），输出稳定；任何校验失败直接非零退出，不写半成品

用法：
    python codes/import_exercise_md.py
    python codes/import_exercise_md.py --dry-run   # 只校验不写文件
"""
import argparse
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(ROOT, "docs", "刷题资料库")
OUT_DIR = os.path.join(ROOT, "codes", "web", "src", "content", "japanese", "exercise")
EXISTING = os.path.join(OUT_DIR, "exercises.json")

# 文件名 → JLPT 级别
FILES = {
    "N5": "【总集·N5】词汇语法选择.md",
    "N4": "【总集·N4】词汇语法选择.md",
    "N3": "【总集·N3】词汇语法选择.md",
    "N2": "【总集·N2】词汇语法选择.md",
}

# 题组标题：## 2026-07-26 #1
SECTION_RE = re.compile(r"^##\s+.*#\s*(\d+)\s*$", re.M)
# 题目 + 四个选项（同一行）
QUESTION_RE = re.compile(
    r"^[ \t]*(\d+)\.\s+(.+?)\n"
    r"[ \t]*A\.\s*(.+?)\s+B\.\s*(.+?)\s+C\.\s*(.+?)\s+D\.\s*(.+?)[ \t]*$",
    re.M,
)
# 答案表：| 1 | A |
ANSWER_RE = re.compile(r"^\|\s*(\d+)\s*\|\s*([A-D])\s*\|\s*$", re.M)


def normalize_question(text: str) -> str:
    """去掉所有空白（含全角空格），用于去重。"""
    return re.sub(r"\s+", "", text)


def parse_file(level: str, path: str) -> list[dict]:
    text = open(path, encoding="utf-8").read()
    sections = list(SECTION_RE.finditer(text))
    if not sections:
        raise ValueError(f"{path}: 没有找到任何题组")

    items: list[dict] = []
    for idx, section in enumerate(sections):
        start = section.end()
        end = sections[idx + 1].start() if idx + 1 < len(sections) else len(text)
        body = text[start:end]
        set_no = section.group(1)

        questions = list(QUESTION_RE.finditer(body))
        answers = {int(n): letter for n, letter in ANSWER_RE.findall(body)}

        if not questions:
            raise ValueError(f"{path}: 题组 #{set_no} 没有解析到题目")
        if len(questions) != len(answers):
            raise ValueError(
                f"{path}: 题组 #{set_no} 题目 {len(questions)} 道，答案 {len(answers)} 条，数量不一致"
            )

        numbers = [int(m.group(1)) for m in questions]
        expected = list(range(1, len(questions) + 1))
        if numbers != expected:
            raise ValueError(
                f"{path}: 题组 #{set_no} 题号不连续：{numbers}"
            )
        if sorted(answers) != expected:
            raise ValueError(
                f"{path}: 题组 #{set_no} 答案题号不连续：{sorted(answers)}"
            )

        for m in questions:
            no = int(m.group(1))
            question = m.group(2).strip()
            options = [m.group(i).strip() for i in range(3, 7)]
            if not question:
                raise ValueError(f"{path}: 题组 #{set_no} 第 {no} 题题干为空")
            if len(options) != 4 or any(not o for o in options):
                raise ValueError(f"{path}: 题组 #{set_no} 第 {no} 题选项不足 4 个")
            items.append(
                {
                    "level": level,
                    "question": question,
                    "options": options,
                    "answer": "ABCD".index(answers[no]),
                }
            )

    return items


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true", help="只校验不写文件")
    args = parser.parse_args()

    existing = json.load(open(EXISTING, encoding="utf-8"))
    seen = {normalize_question(ex["question"]): ex.get("id", "?") for ex in existing}
    summary = []

    for level, filename in FILES.items():
        path = os.path.join(SRC_DIR, filename)
        if not os.path.isfile(path):
            print(f"✗ 缺少源文件：{path}", file=sys.stderr)
            return 1

        items = parse_file(level, path)
        out: list[dict] = []
        for i, item in enumerate(items, 1):
            key = normalize_question(item["question"])
            if key in seen:
                raise ValueError(
                    f"{filename}: 第 {i} 题与已有题目重复（{seen[key]}）：{item['question']}"
                )
            seen[key] = f"ex-{level.lower()}-{i:03d}"
            out.append(
                {
                    "id": f"ex-{level.lower()}-{i:03d}",
                    "type": "choice",
                    "level": level,
                    "examType": "jlpt",
                    "category": "词汇语法选择",
                    "question": item["question"],
                    "options": item["options"],
                    "answer": item["answer"],
                    "explanation": "",
                }
            )

        out_path = os.path.join(OUT_DIR, f"choice-{level.lower()}.json")
        if not args.dry_run:
            with open(out_path, "w", encoding="utf-8", newline="\n") as f:
                json.dump(out, f, ensure_ascii=False, indent=2)
                f.write("\n")
        summary.append((level, len(out), out_path))

    total = sum(n for _, n, _ in summary)
    print(f"{'[dry-run] ' if args.dry_run else ''}导入完成：{total} 道")
    for level, n, path in summary:
        print(f"  {level}: {n:>3} 道 → {os.path.relpath(path, ROOT)}")
    print(f"  现有 demo: {len(existing)} 道（未改动）")
    print(f"  导入后 choice 合计: {total + sum(1 for ex in existing if ex.get('type') == 'choice')} 道")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as e:
        print(f"✗ {e}", file=sys.stderr)
        sys.exit(1)
