# Dusk Weaver

A tiny acrobat hero who hangs from a silk strand on top of your Windows desktop. They swing across the screen over whatever you are working on, somersault in mid-air, hang by their legs from the left and right edges, climb the sides of the screen, hang by their knees from the top, and sit on the window in front. Now and then a line falls short and they drop to the taskbar, land on one knee, walk about and climb back up. Along the way they wave, salute, shrug and throw silk lines from the hand.

Dusk Weaver is an original character with their own design. This project is not affiliated with Marvel and contains no Marvel artwork.

![Dusk Weaver hanging](docs/hanging.png)
![Dusk Weaver from the back](docs/back.png)

## Run it

Needs Windows and Node.js 22 or newer.

```
npm install
npm start
```

`npm run dist` builds a Windows installer into `dist/`.

## Play

- **Pointer:** they watch your pointer, reach for it when it rests close by, and sometimes hang from it. Move it quickly and they let go. They leave it alone while you type.
- **Petting:** rub the pointer back and forth over them. Poke them too often and they sulk.
- **Night naps:** between 11 pm and 6 am, once you have been away for four minutes, they sleep in a silk hammock. Click to wake them.
- **Focus timer:** start it from the tray menu. They sit quietly beside a ring that shows the time left, then celebrate.

## Quiet while you work

While you use the mouse or keyboard, Dusk Weaver moves far less. About six seconds after you stop, they get lively again. The app only reads how long ago the last input was, never what you typed or clicked. You can turn this off in the tray menu.

## Games, start-up and two screens

- Dusk Weaver hides while any app is fullscreen, on any monitor, and comes back afterwards.
- The installed app starts with Windows. You can turn that off in the tray menu.
- With a second monitor connected, they swing from one screen to the other.

## Controls

- Click Dusk Weaver once and they go and sit on one of your open windows until told otherwise. Click three times and they move around again.
- Drag them with the left mouse button and let go to fling them. Clicks anywhere else go to your apps.
- Right-click the tray icon to pause, hide, rest somewhere, resize, change how active they are, start with Windows, or quit.

## How it works

- Electron provides a transparent, click-through, always-on-top window.
- The body is sculpted in code from blended volumes, turned into a skinned mesh at start-up, and drawn with Three.js.
- The suit is painted in a shader, and the strand is a simulated line with a twisted-fibre shader.
- To sit on windows, the app reads the position and class of the window in front, never its title or contents.
- The app makes no network requests. Settings stay in your Windows user profile.

`npm run shots` renders test poses and checks launch, dragging and a full swing.
