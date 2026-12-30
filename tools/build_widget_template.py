"""生成任务板小组件的 Adaptive Card 模板与兜底数据。"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WIDGETS = ROOT / "widgets"
WIDGETS.mkdir(exist_ok=True)


def header():
    return {
        "type": "ColumnSet",
        "spacing": "none",
        "columns": [
            {
                "type": "Column",
                "width": "stretch",
                "items": [
                    {
                        "type": "TextBlock",
                        "text": "任务板",
                        "weight": "bolder",
                        "size": "medium",
                        "spacing": "none",
                    }
                ],
            },
            {
                "type": "Column",
                "width": "auto",
                "items": [
                    {
                        "type": "TextBlock",
                        "text": "剩 ${activeCount}",
                        "size": "small",
                        "isSubtle": True,
                        "spacing": "none",
                        "horizontalAlignment": "right",
                    }
                ],
            },
        ],
    }


def task_row(index):
    return {
        "type": "Container",
        "spacing": "small",
        "$when": "${has%d}" % index,
        "selectAction": {"type": "Action.OpenUrl", "url": "${openUrl}"},
        "items": [
            {
                "type": "ColumnSet",
                "columns": [
                    {
                        "type": "Column",
                        "width": "auto",
                        "verticalContentAlignment": "center",
                        "items": [
                            {
                                "type": "ActionSet",
                                "actions": [
                                    {
                                        "type": "Action.Execute",
                                        "title": "✓",
                                        "verb": "complete:${task%dId}" % index,
                                        "style": "positive",
                                    }
                                ],
                            }
                        ],
                    },
                    {
                        "type": "Column",
                        "width": "stretch",
                        "verticalContentAlignment": "center",
                        "items": [
                            {
                                "type": "TextBlock",
                                "text": "${task%dTitle}" % index,
                                "wrap": True,
                                "maxLines": 2,
                                "weight": "bolder",
                            },
                            {
                                "type": "TextBlock",
                                "text": "${task%dMeta} · ${task%dPriority}" % (index, index),
                                "spacing": "none",
                                "size": "small",
                                "isSubtle": True,
                                "wrap": True,
                            },
                        ],
                    },
                ],
            }
        ],
    }


def done_row(index):
    return {
        "type": "Container",
        "spacing": "small",
        "$when": "${hasDone%d}" % index,
        "items": [
            {
                "type": "ColumnSet",
                "columns": [
                    {
                        "type": "Column",
                        "width": "auto",
                        "verticalContentAlignment": "center",
                        "items": [
                            {
                                "type": "ActionSet",
                                "actions": [
                                    {
                                        "type": "Action.Execute",
                                        "title": "↩",
                                        "verb": "restore:${done%dId}" % index,
                                    }
                                ],
                            }
                        ],
                    },
                    {
                        "type": "Column",
                        "width": "stretch",
                        "verticalContentAlignment": "center",
                        "items": [
                            {
                                "type": "TextBlock",
                                "text": "${done%dTitle}" % index,
                                "wrap": True,
                                "maxLines": 1,
                                "size": "small",
                                "isSubtle": True,
                            }
                        ],
                    },
                ],
            }
        ],
    }


def empty_state():
    return {
        "type": "TextBlock",
        "text": "暂无任务，打开任务板添加一条。",
        "isSubtle": True,
        "wrap": True,
        "spacing": "medium",
        "$when": "${isEmpty}",
    }


def footer():
    return {
        "type": "ActionSet",
        "spacing": "medium",
        "actions": [
            {
                "type": "Action.OpenUrl",
                "title": "打开任务板",
                "url": "${openUrl}",
            }
        ],
    }


small_block = {
    "type": "Container",
    "$when": '${$host.widgetSize == "small"}',
    "items": [
        {
            "type": "TextBlock",
            "text": "任务板",
            "weight": "bolder",
            "size": "medium",
            "spacing": "none",
        },
        {
            "type": "TextBlock",
            "text": "已完成 ${doneCount} / ${total}",
            "size": "small",
            "isSubtle": True,
            "spacing": "small",
        },
        {
            "type": "TextBlock",
            "text": "${nextTitle}",
            "weight": "bolder",
            "wrap": True,
            "maxLines": 2,
            "spacing": "small",
        },
        {
            "type": "TextBlock",
            "text": "${nextMeta}",
            "size": "small",
            "isSubtle": True,
            "spacing": "none",
        },
        {
            "type": "ActionSet",
            "spacing": "small",
            "actions": [
                {
                    "type": "Action.OpenUrl",
                    "title": "打开任务板",
                    "url": "${openUrl}",
                }
            ],
        },
    ],
}

medium_block = {
    "type": "Container",
    "$when": '${$host.widgetSize == "medium"}',
    "items": [header()]
    + [task_row(i) for i in range(1, 6)]
    + [empty_state(), footer()],
}

large_block = {
    "type": "Container",
    "$when": '${$host.widgetSize == "large"}',
    "items": [header()]
    + [task_row(i) for i in range(1, 9)]
    + [empty_state()]
    + [
        {
            "type": "Container",
            "spacing": "medium",
            "$when": "${doneCount > 0}",
            "items": [
                {
                    "type": "TextBlock",
                    "text": "已完成 ${doneCount}",
                    "size": "small",
                    "isSubtle": True,
                    "weight": "bolder",
                    "spacing": "none",
                }
            ]
            + [done_row(i) for i in range(1, 4)],
        },
        footer(),
    ],
}

template = {
    "$schema": "http://adaptivecards.io/schemas/adaptive-card.json",
    "type": "AdaptiveCard",
    "version": "1.6",
    "body": [small_block, medium_block, large_block],
}

data = {
    "total": 0,
    "doneCount": 0,
    "activeCount": 0,
    "progress": 0,
    "isEmpty": True,
    "hasNext": False,
    "nextTitle": "暂无任务",
    "nextMeta": "添加第一条任务",
    "openUrl": "https://yao2004-netizen.github.io/taskboard-widget/",
}
for i in range(1, 9):
    data["has%d" % i] = False
    data["task%dId" % i] = ""
    data["task%dTitle" % i] = ""
    data["task%dMeta" % i] = ""
    data["task%dPriority" % i] = ""
for i in range(1, 4):
    data["hasDone%d" % i] = False
    data["done%dId" % i] = ""
    data["done%dTitle" % i] = ""

(WIDGETS / "taskboard.json").write_text(
    json.dumps(template, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
)
(WIDGETS / "data.json").write_text(
    json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
)
print("Wrote", WIDGETS / "taskboard.json", "and", WIDGETS / "data.json")
