# Ran Xu · My Little Room

[Open the site](https://ranx23333.github.io/)

I built this personal site for CSI205TC Networking and Distributed Computing (CW1) at Xi’an Jiaotong-Liverpool University, Entrepreneur College (Taicang).

## Around the room

Drag to turn the room or scroll to zoom. Click an object or use the bottom menu. The desk opens my portfolio, and the lamp switches between day and night. Use **中 / EN** to change the language.

- **Desk** — Browse case studies on CIMA child behaviour video analysis, my Trip.com Group HQ internship, SmartGo’s 13-floor wayfinding prototype, CUMCM 2025, CyberC 2025, DTS110, Douyin Skill Forge, BlueMax AI and CSI205TC. Click a diagram to enlarge it.
- **Turntable and piano** — Play a synthesised Lo-Fi loop or try the eight piano notes with **A S D F G H J K**. The piano also has demo melodies. The browser generates the audio with the Web Audio API.
- **Sports corner and diorama** — See what I do outside class and zoom in on my miniature sticker scenes.

## Run it locally

From the directory containing `index.html`, run the command below and open [port 8000](http://127.0.0.1:8000/) in your browser. The site uses HTML, CSS and JavaScript modules. The Three.js modules are included locally.

```sh
python3 -m http.server 8000
```

Use a recent desktop or mobile browser with WebGL 2 and import map support. Safari 16.4 or later supports import maps.

| Path | Contents |
| --- | --- |
| `index.html`, `css/style.css` | Page, metadata, layout and day/night styles |
| `js/main.js`, `js/data.js` | Interface and bilingual text |
| `js/room.js`, `js/audio.js` | Three.js room and Web Audio synthesis |
| `assets/diagrams/`, `assets/stickers/` | Project diagrams, screenshots and diorama photos |
| `vendor/three/` | Three.js r180 and its [MIT licence](vendor/three/LICENSE) |

Site code and content © 2026 Ran Xu · [University email](mailto:Ran.Xu24@student.xjtlu.edu.cn)
