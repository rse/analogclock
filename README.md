
AnalogClock
===========

**Analog Clock for OBS Studio or vMix**

[![NPM](https://nodei.co/npm/@rse/analogclock.svg?downloads=true&stars=true)](https://nodei.co/npm/@rse/analogclock/)

[![github (author stars)](https://img.shields.io/github/stars/rse?logo=github&label=author%20stars&color=%233377aa)](https://github.com/rse)
[![github (author followers)](https://img.shields.io/github/followers/rse?label=author%20followers&logo=github&color=%234477aa)](https://github.com/rse)

Abstract
--------

**AnalogClock** is a plain HTML/CSS/JS Browser Source layer for video mixers like
[OBS Studio](https://obsproject.com/) and [vMix](https://www.vmix.com/), which
displays a timer as colored segments on a classic analog clock face. It is
usually used as a subtle countdown until an event starts or to show the
remaining time of a break.

It is also very useful for timing your own presentation: the segments on an
analog clock can be spotted at a glance, so the current timing situation is
understood immediately, even in high-adrenaline situations.

![AnalogClock screenshot](screenshot.png)

Ad-Hoc Use
----------

A centrally deployed version of **AnalogClock** is available under
the URL https://rse.github.io/analogclock/. Use this if you
want to use **AnalogClock** without any local installation.
Configure its options by grabbing down the options form tab on the top.

Remote Use in Video Mixer
-------------------------

1. Add your *Browser Source* source to *OBS Studio*:

   - Local File: **(disabled)**
   - URL: `https://rse.github.io/analogclock/#embed&`*options*
   - Width: **1920** (or whatever is your stream resolution width)
   - Height: **1080** (or whatever is your stream resolution height)
   - Use custom frame rate: **(disabled)**
   - Control audio via OBS: **(disabled)**
   - Custom CSS: **(empty)**
   - Shutdown source when not visible: **(enabled)**
   - Refresh browser when scene becomes active: **(enabled)**

   Or add your *Web Browser* input to *vMix*:

   - URL: `https://rse.github.io/analogclock/#embed&`*options*
   - Width: **1920** (or whatever is your stream resolution width)
   - Height: **1080** (or whatever is your stream resolution height)

Local Use in Video Mixer
------------------------

1. Install [Node.js](https://nodejs.org/) and [Git](https://git-scm.com/).

2. Clone the **AnalogClock** sources:<br/>
   `git clone --depth 1 https://github.com/rse/analogclock`<br/>
   `cd analogclock`<br/>

3. Download all dependencies:<br/>
   `$ npm install`

4. Add your *Browser Source* source to *OBS Studio*:

   - Local File: **(disabled)**
   - URL: *local-path*`/analogclock/index.html#embed&`*options*
   - Width: **1920** (or whatever is your stream resolution width)
   - Height: **1080** (or whatever is your stream resolution height)
   - Use custom frame rate: **(disabled)**
   - Control audio via OBS: **(disabled)**
   - Custom CSS: **(empty)**
   - Shutdown source when not visible: **(enabled)**
   - Refresh browser when scene becomes active: **(enabled)**

   Or add your *Web Browser* input to *vMix*:

   - URL: `file://`*local-path*`/analogclock/index.html#embed&`*options*
   - Width: **1920** (or whatever is your stream resolution width)
   - Height: **1080** (or whatever is your stream resolution height)

Options
-------

### Time Options

- **until**=*iso-time* (duration for segment display until time in ISO format `YYYY-MM-DDTHH:MM:SS`, default: none)
- **duration**=*minutes* (duration for segment display in 1-60 minutes, default: none)
- **fraction**=*minutes* (fraction in minutes to round up duration, default: none)
- **autohide** (whether to automatically hide clock when timer ended, default: false)

Hint: if either option `duration` or `until` are given, the clock with
show a done/todo-segment and, with option `autohide`, automatically
hides once the ending time is reached.

### Appearance Options

- **size**=*size* (width/height of clock in pixels or percentage, default: `100%`)
- **opacity**=*number* (amount of opacity of clock in 0.0-1.0 range, default: `1.0`)
- **center**=*boolean* (whether to center clock vertically and horizontally, default: `true`)
- **moving** (whether to move/fly in clock initially, default: true)

### Theme Options

- **background0**=*color* (canvas background color, default: `transparent`)
- **background1**=*color* (plate border color, default: `#555555`)
- **background2**=*color* (plate body color, default: `#f0f0f0`)
- **background3**=*color* (soft attention overlay color, default: `#ffcc66`)
- **background4**=*color* (hard attention overlay color, default: `#ff6666`)
- **ticks**=*color* (color of ticks, default: `#333333`)
- **digits**=*color* (color of digits, default: `#777777`)
- **pointer1**=*color* (color of hour pointer, default: `#000000`)
- **pointer2**=*color* (color of minute pointer, default: `#222222`)
- **pointer3**=*color* (color of second pointer, default: `#cc0000`)
- **segment1**=*color* (outer color of done segment display, default: `#b06820`)
- **segment2**=*color* (inner color of done segment display, default: `#f4dbc2`)
- **segment3**=*color* (outer color of todo segment display, default: `#2068b0`)
- **segment4**=*color* (inner color of todo segment display, default: `#c2dbf4`)
- **segment5**=*color* (outer color of overrun segment display, default: `#c03000`)
- **segment6**=*color* (inner color of overrun segment display, default: `#ff6030`)

### Hint Options

- **lang**=*iso-cc* (language as ISO country-code for voice messages, default: `en`)
- **overrun** (whether to draw overrun segment, default: true)
- **voice** (whether to play any voice messages or sounds, default: false)
- **volume**=*number* (volume of voice messages and sounds in 0.0-1.0 range, default: `0.10`)

### UI Options

- **embed** (whether the clock is embedded and hence provides no options side-bar, default: false)

Hint: without option `embed`, a small grab handle on the top border of the
canvas allows you to pull down (and push up again) a side-bar for
interactively controlling all of the above options. Every change is
immediately reflected in the page URL, and the side-bar also shows the
resulting clock URL for copying it into OBS Studio or vMix. The option
`embed` is reflected in this clock URL only, never in the page URL.
Its button "Reset" switches all options back to their defaults.

Control
-------

For interactively controlling **AnalogClock** press:

- duration-based timer of (*N* x 10) + *M* minutes:<br/>
  <kbd>d</kbd> <kbd>*N*</kbd> <kbd>*M*</kbd> (*N* = `0` ... `5`, *M* = `0` ... `9`)
- until-based timer to (*N* x 10) + *M* minute:<br/>
  <kbd>u</kbd> <kbd>*N*</kbd> <kbd>*M*</kbd> (*N* = `0` ... `5`, *M* = `0` ... `9`)
- termination of timer:<br/>
  <kbd>x</kbd>
- manual attention via *N* times clock flashing:<br/>
  <kbd>a</kbd> <kbd>*N*</kbd> <kbd>s</kbd> (*N* = `1` ... `9`, soft/orange) or<br/>
  <kbd>a</kbd> <kbd>*N*</kbd> <kbd>h</kbd> (*N* = `1` ... `9`, hard/red)
- manual voice hints:<br/>
  <kbd>h</kbd> <kbd>s</kbd> (slower)<br/>
  <kbd>h</kbd> <kbd>f</kbd> (faster)<br/>
  <kbd>h</kbd> <kbd>m</kbd> (message)

HUDS
----

Alternatively, instead of running **AnalogClock** as a standalone
application, it can also be run on top of [Head-Up-Display Server
(HUDS)](https://github.com/rse/huds). The advantage is that instead
of having to interactively control **AnalogClock**, it can be remote
controlled through HTTP and MQTT.

For this, run HUDS with **AnalogClock** with:

```sh
npx huds -a 0.0.0.0 -p 9999 -d analogclock:index-huds.html,index-huds.yaml
```

And then use the following URL for rending **AnalogClock** in OBS Studio or vMix:

`https://localhost:9999/analogclock/`

Finally, use the following URLs with HTTP `GET` requests for remote
controlling **AnalogClock** from e.g. Stream Deck, Companion,
CentralControl or ShowCockpit:

- `https://localhost:9999/analogclock/event/duration.`*N* (*N* = `0`...`59`)
- `https://localhost:9999/analogclock/event/until.`*N* (*N* = `0`...`59`)
- `https://localhost:9999/analogclock/event/attention.`*N*`.`*type* (*N* = `1`...`9`, *type* = `soft` or `hard`)
- `https://localhost:9999/analogclock/event/terminate`
- `https://localhost:9999/analogclock/event/hint.slower`
- `https://localhost:9999/analogclock/event/hint.faster`
- `https://localhost:9999/analogclock/event/hint.message`

License
-------

Copyright &copy; 2021-2026 Dr. Ralf S. Engelschall (http://engelschall.com/)

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be included
in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

