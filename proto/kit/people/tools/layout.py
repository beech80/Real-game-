# Where each part lies.  A0: the working square of 1024 (make.py).  LA: colour map, LB: relief map (x, y, w, h, turned on its side).  people.js reads the same numbers from people.json.
A0 = {'head': (4, 4, 440, 740), 'cloth': (452, 4, 568, 740), 'hand': (4, 752, 300, 136), 'neck': (4, 894, 300, 126), 'eye': (312, 752, 96, 96), 'teeth': (312, 856, 96, 64), 'mouth': (312, 928, 96, 92), 'shoe': (416, 752, 200, 268), 'skirt': (624, 752, 396, 268)}
SA, SB = (1024, 512), (512, 640)
LA = {'head': (4, 4, 740, 440, 1), 'cloth': (752, 4, 268, 366, 0), 'skirt': (752, 378, 268, 130, 0), 'hand': (4, 452, 252, 56, 0), 'neck': (264, 452, 230, 56, 0), 'shoe': (502, 452, 110, 56, 0), 'mouth': (620, 452, 40, 56, 0), 'teeth': (668, 452, 40, 56, 0), 'eye': (716, 452, 24, 56, 0)}
LB = {'head': (4, 4, 380, 226, 1), 'cloth': (4, 238, 386, 398, 0), 'skirt': (398, 238, 110, 398, 0), 'hand': (392, 4, 116, 90, 0), 'neck': (392, 102, 116, 60, 0), 'shoe': (392, 170, 116, 60, 0)}
