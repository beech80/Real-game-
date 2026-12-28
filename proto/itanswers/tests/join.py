import sys; from PIL import Image
P=[Image.open(f'tests/out/{n}.png').convert('RGB') for n in sys.argv[1:]]; p=[i for i in P if i.height>i.width]; l=[i for i in P if i.width>i.height]
im=Image.new('RGB',(390*len(p)+(844 if l else 0),844)); [im.paste(i,(390*k,0)) for k,i in enumerate(p)]; [im.paste(i,(390*len(p),k*400)) for k,i in enumerate(l[:2])]; im.save('tests/out/x.jpg',quality=88)
