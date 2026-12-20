/*
**  AnalogClock ~ Analog Clock for OBS Studio or vMix
**  Copyright (c) 2021-2026 Dr. Ralf S. Engelschall <rse@engelschall.com>
**
**  Permission is hereby granted, free of charge, to any person obtaining
**  a copy of this software and associated documentation files (the
**  "Software"), to deal in the Software without restriction, including
**  without limitation the rights to use, copy, modify, merge, publish,
**  distribute, sublicense, and/or sell copies of the Software, and to
**  permit persons to whom the Software is furnished to do so, subject to
**  the following conditions:
**
**  The above copyright notice and this permission notice shall be included
**  in all copies or substantial portions of the Software.
**
**  THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
**  EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
**  MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
**  IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
**  CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
**  TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
**  SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
*/

/*  the clock knowledge encapsulation  */
class AnalogClock {
    /*  the default properties  */
    static defaults = {
        size:        "100%",
        opacity:     1.0,
        center:      true,
        background0: "transparent",
        background1: "#555555",
        background2: "#f0f0f0",
        background3: "#ffcc66",
        background4: "#ff9966",
        ticks:       "#555555",
        digits:      "#777777",
        pointer1:    "#000000",
        pointer2:    "#222222",
        pointer3:    "#cc3300",
        segment1:    "#b06820",
        segment2:    "#f4dbc2",
        segment3:    "#2068b0",
        segment4:    "#c2dbf4",
        segment5:    "#cc3300",
        segment6:    "#ff9966",
        overrun:     true,
        voice:       false,
        volume:      0.10,
        moving:      true,
        autohide:    false,
        lang:        "en"
    }

    /*  the URL parameters (from fragment, with legacy query as fallback)  */
    static params () {
        const url = new URL(document.location)
        return new URLSearchParams([
            ...url.searchParams,
            ...new URLSearchParams(url.hash.replace(/^#/, ""))
        ])
    }
    constructor (props = {}) {
        /*  take over properties (with legacy option "silent" as inverse of option "voice")  */
        this.props = { ...AnalogClock.defaults, ...props }
        if (props.voice === undefined && props.silent !== undefined)
            this.props.voice = !props.silent

        /*  initialize internal state  */
        this.duration   = 0
        this.mode       = null
        this.started    = null
        this.ending     = 0
        this.ended      = false
        this.flashed    = false
        this.ticked     = false
        this.left       = {}
        this.at         = {}
        this.svg        = null
        this.svg2       = null
        this.svg3       = null
        this.svgRefs    = {}
        this.stopping   = false
        this.ontimer    = null
        this.segFrom    = null
        this.segTo      = null

        /*  create DOM fragment  */
        this.el = $(`
            <div class="analogclock">
                <div class="canvas">
                    <div class="svg1"></div>
                    <div class="svg2"></div>
                    <div class="svg3"></div>
                </div>
            </div>
        `)
        $(this.el)
            .css("width",   this.props.size)
            .css("height",  this.props.size)
            .css("opacity", this.props.opacity)
        this.elCanvas = $(".canvas",       this.el).get(0)
        this.elSVG1   = $(".canvas .svg1", this.el).get(0)
        this.elSVG2   = $(".canvas .svg2", this.el).get(0)
        this.elSVG3   = $(".canvas .svg3", this.el).get(0)

        /*  inject DOM fragment into DOM tree  */
        $(".analogclock-container").append(this.el)

        /*  override background color and centering  */
        $("body")
            .css("background-color", this.props.background0)
            .toggleClass("analogclock-centered", !!this.props.center)

        /*  apply volume of voice messages and sounds  */
        soundvm.volume(this.props.volume)
        soundfx.volume(this.props.volume)
    }
    played (id) {
        /*  wait until a voice message started playing (or failed to play or timed out)  */
        if (id === null)
            return Promise.resolve()
        return new Promise((resolve) => {
            const done = () => {
                clearTimeout(timeout)
                soundvm.off("play",      done, id)
                soundvm.off("playerror", done, id)
                resolve()
            }
            const timeout = setTimeout(done, 3000)
            soundvm.once("play",      done, id)
            soundvm.once("playerror", done, id)
        })
    }
    start (options = {}) {
        /*  take over auto-hide option (as it can be changed later, with legacy name as fallback)  */
        const autohide = options.autohide ?? options.autostop
        if (autohide !== undefined)
            this.props.autohide = autohide

        /*  setup an update interval  */
        this.stopping = false
        const cb = async () => {
            if (this.stopping)
                return
            if (this.ending > 0) {
                for (const p of [ 33, 66 ]) {
                    if (this.at[p] && !this.at[p].done && moment().isSameOrAfter(moment.unix(this.at[p].time))) {
                        if (this.props.voice) {
                            const id = soundvm.play(`time-at-${p}p-${this.props.lang}`)
                            await this.played(id)
                        }
                        this.at[p].done = true

                        /*  for short timers without any minutes-left hints, flash softly at 66% instead  */
                        if (p === 66 && !this.flashed && this.left[1].time === 0) {
                            this.flashed = true
                            this.attention(5, "soft")
                            if (this.props.voice)
                                soundfx.play("jingle2")
                        }
                        break
                    }
                }
                for (const i of [ 5, 4, 3, 2, 1 ]) {
                    if (this.left[i] && this.left[i].time > 0 && !this.left[i].done &&
                        moment().isSameOrAfter(moment.unix(this.left[i].time))) {
                        if (this.props.voice) {
                            const id = soundvm.play(`time-left-${i}m-${this.props.lang}`)
                            await this.played(id)
                        }
                        this.left[i].done = true
                        if (!this.flashed) {
                            this.flashed = true
                            this.attention(5, "soft")
                            if (this.props.voice)
                                soundfx.play("jingle2")
                        }
                        break
                    }
                }
                if (!this.ended && moment().isSameOrAfter(moment.unix(this.ending))) {
                    /*  end timer  */
                    if (this.props.voice) {
                        const id = soundvm.play(`time-left-0m-${this.props.lang}`)
                        await this.played(id)
                        soundfx.play("scale1")
                    }
                    this.ended  = true
                    this.ending = 0
                    this.attention(5, "hard").then(() => {
                        if (this.props.autohide)
                            this.stop()
                    })
                }
            }
            this.update()
            requestAnimationFrame(cb)
        }
        requestAnimationFrame(cb)

        /*  render timer once and fly it in  */
        setTimeout(() => {
            this.update()
            if (this.props.voice)
                soundfx.play("slide4")
            anime.animate(this.elCanvas, {
                duration:  1000,
                autoplay:  true,
                ease:      "outBounce",
                delay:     200,
                ...(this.props.moving ? { bottom: [ 2000, 0 ] } : {}),
                opacity:   [ 1.0, 1.0 ]
            })
        }, 0)

        /*  optionally start timer  */
        this.timer(options)
    }
    configure (props = {}) {
        /*  take over properties  */
        Object.assign(this.props, props)

        /*  re-apply styles  */
        $(this.el)
            .css("width",   this.props.size)
            .css("height",  this.props.size)
            .css("opacity", this.props.opacity)
        $("body")
            .css("background-color", this.props.background0)
            .toggleClass("analogclock-centered", !!this.props.center)

        /*  re-apply volume of voice messages and sounds  */
        soundvm.volume(this.props.volume)
        soundfx.volume(this.props.volume)

        /*  skip re-rendering if no clock face property changed  */
        if (!Object.keys(props).some((key) => /^(?:background[1-4]|ticks|digits|pointer[1-3])$/.test(key)))
            return

        /*  force re-rendering of all layers  */
        for (const el of [ this.elSVG1, this.elSVG2, this.elSVG3 ])
            $(el).empty()
        this.svg     = null
        this.svg2    = null
        this.svg3    = null
        this.svgRefs = {}
        this.update()
    }
    stop () {
        /*  fly timer out and stop updating  */
        if (this.props.voice)
            soundfx.play("whoosh2")
        return anime.animate(this.elCanvas, {
            duration:  1000,
            autoplay:  true,
            ease:      "outSine",
            delay:     0,
            opacity:   [ 1.0, 0.0 ]
        }).then(() => {
            this.stopping = true
        })
    }
    timer (options) {
        /*  determine duration  */
        this.duration = 0
        if (options.duration !== undefined) {
            this.duration = Math.min(parseInt(options.duration, 10) * 60, 60 * 60)
        }
        else if (options.until !== undefined) {
            this.duration = moment.duration(moment(options.until).diff(moment())).asSeconds()
            if (this.duration < 0)
                this.duration = 1
        }

        /*  determine how the timer was started (if at all)  */
        this.mode = null
        if (this.duration > 0)
            this.mode = options.duration !== undefined ? "duration" : "until"

        /*  determine the duration-related information  */
        if (this.duration > 0) {
            const now = moment().unix()
            this.started   = now
            this.ending    = now + this.duration
            if (options.fraction !== undefined)
                this.ending = Math.ceil(this.ending / (5 * 60)) * (5 * 60)
            this.ended     = false
            this.flashed   = false
            this.left = {}
            for (let i = 1; i <= 5; i++)
                this.left[i] = { time: (this.ending - this.started) > i * 60 ? this.ending - i * 60 : 0, done: false }
            this.at = {
                33: { time: this.started + ((this.ending - this.started) / 3), done: false },
                66: { time: this.ending  - ((this.ending - this.started) / 3), done: false }
            }
            const minuteOf = (t) => {
                const m = moment.unix(t)
                return m.minutes() + m.seconds() / 60
            }
            this.segFrom   = minuteOf(this.started)
            this.segTo     = minuteOf(this.ending)
        }
        else {
            this.ending   = 0
            this.ended    = true
        }

        /*  clear existing segments  */
        for (let i = 1; i <= 6; i++)
            this.svgRefs[`segment${i}`]?.clear()

        /*  notify about started or stopped timer  */
        if (this.ontimer !== null)
            this.ontimer()
    }
    attention (level = 1, type = "soft") {
        /*  flash the soft or hard attention overlay the given number of times  */
        const opacity = [ ...Array.from({ length: level }, () => [ 0.0, 0.5 ]).flat(), 0.0 ]
        return anime.animate(type === "soft" ? this.elSVG2 : this.elSVG3, {
            duration:  level * 1000,
            autoplay:  true,
            ease:      "inOutSine",
            delay:     0,
            opacity
        }).then()
    }
    hint (type) {
        /*  play a voice hint message (if voice is enabled)  */
        const messages = { message: "hint-message", faster: "speed-faster", slower: "speed-slower" }
        if (!Object.hasOwn(messages, type))
            throw new Error("invalid hint type")
        if (!this.props.voice)
            return Promise.resolve()
        return this.played(soundvm.play(`${messages[type]}-${this.props.lang}`))
    }
    render (W, H) {
        /*  initially render overlays and clock (once)  */
        if (this.svg2 === null) {
            /*  initially render overlay  */
            const el = this.elSVG2
            const svg = SVG().addTo(el).viewbox(0, 0, W, H)
            this.svg2 = svg
            const R = Math.ceil(W / 2)
            svg.circle(R * 2).move(0, 0).fill(this.props.background3)
        }
        if (this.svg3 === null) {
            /*  initially render overlay  */
            const el = this.elSVG3
            const svg = SVG().addTo(el).viewbox(0, 0, W, H)
            this.svg3 = svg
            const R = Math.ceil(W / 2)
            svg.circle(R * 2).move(0, 0).fill(this.props.background4)
        }
        if (this.svg === null) {
            /*  initially render clock  */
            const el = this.elSVG1
            const svg = SVG().addTo(el).viewbox(0, 0, W, H)
            this.svg = svg
            const R = Math.ceil(W / 2)

            /*  create backgrounds  */
            svg.circle(R * 2).move(0, 0).fill(this.props.background1)
            svg.circle(R * 2 - 20).move(10, 10).fill(this.props.background2)
            for (let i = 1; i <= 6; i++)
                this.svgRefs[`segment${i}`] = svg.group()
            svg.circle(40).move(R - 20, R - 20).fill(this.props.background1)

            /*  create tick lines  */
            for (let i = 1; i <= 60; i++) {
                const w = i % 5  === 0 ? 8  : 2
                const l = i % 15 === 0 ? 30 : 20
                svg.line(0, 0, 0, l)
                    .move(R, 30)
                    .rotate((360 / 60) * i, R, R)
                    .stroke({ color: this.props.ticks, width: w })
                    .css({ "stroke-linecap": "round" })
                if (i % 5 === 0) {
                    const g = svg.group()
                    const digit = (i / 5).toString()
                    const t = g.text(digit)
                        .fill(this.props.digits)
                        .font({
                            family: "TypoPRO Source Sans Pro",
                            anchor: "middle",
                            size:   (i / 5) % 3 === 0 ? 65 : 55,
                            weight: (i / 5) % 3 === 0 ? "bold" : "normal"
                        })
                    g.center(R, (i / 5) % 3 === 0 ? 100 : 90)
                        .rotate((360 / 12) * (i / 5), R, R)
                    t.rotate(-(360 / 12) * (i / 5))
                }
            }

            /*  create pointers  */
            this.svgRefs.p1 = svg.line(0, 0, 0, R - (30 + 100))
                .move(R, 30 + 100)
                .stroke({ color: this.props.pointer1, width: 25 })
                .css({ "stroke-linecap": "round" })
            this.svgRefs.p2 = svg.line(0, 0, 0, R - 30)
                .move(R, 30)
                .stroke({ color: this.props.pointer2, width: 15 })
                .css({ "stroke-linecap": "round" })
            this.svgRefs.p3 = svg.line(0, 0, 0, R - 30)
                .move(R, 30)
                .stroke({ color: this.props.pointer3, width: 5 })
                .css({ "stroke-linecap": "round" })
        }
    }
    update () {
        /*  render the clock once and update its pointers and segments  */
        const W = 500
        const H = 500
        this.render(W, H)

        /*  update clock pointers  */
        const R = Math.ceil(W / 2)
        const now = moment()
        const HH = now.hours()
        const M  = now.minutes()
        const S  = now.seconds()
        const MS = now.milliseconds()
        this.svgRefs.p1.untransform().rotate((360 / 12) * (HH % 12) + (360 / 12) / 60   * M,  R, R)
        this.svgRefs.p2.untransform().rotate((360 / 60) * M         + (360 / 60) / 60   * S,  R, R)
        this.svgRefs.p3.untransform().rotate((360 / 60) * S         + (360 / 60) / 1000 * MS, R, R)

        /*  play tick sound once per full minute  */
        if (S === 0 && !this.ticked) {
            if (this.props.voice)
                soundfx.play("click5")
            this.ticked = true
        }
        else if (S > 0)
            this.ticked = false

        /*  redraw clock segments  */
        const makeSegment = (seg, rad1, rad2, max, b, col) => {
            const x1 = R + Math.cos(rad1) * (R - b)
            const y1 = R - Math.sin(rad1) * (R - b)
            const x2 = R + Math.cos(rad2) * (R - b)
            const y2 = R - Math.sin(rad2) * (R - b)
            const path = seg.first() ?? seg.path()
            path.plot(`M ${R} ${R} L ${x1} ${y1} A ${R - b} ${R - b} 0 ${max} 1 ${x2} ${y2} Z`).fill(col)
        }
        const b = 10
        const segNow = M + (1 / 60) * S
        const deg1 = (360 / 60) * this.segFrom
        const deg2 = (360 / 60) * segNow
        const deg3 = (360 / 60) * this.segTo
        const rad1 = SVG.utils.radians(90 - deg1)
        const rad2 = SVG.utils.radians(90 - deg2)
        const rad3 = SVG.utils.radians(90 - deg3)
        const largeArc = (from, to) => (to - from + 360) % 360 > 180 ? 1 : 0
        if (this.segFrom !== null && !this.ended) {
            const max12 = largeArc(deg1, deg2)
            const max23 = largeArc(deg2, deg3)
            makeSegment(this.svgRefs.segment1, rad1, rad2, max12, 0, this.props.segment1)
            makeSegment(this.svgRefs.segment2, rad1, rad2, max12, b, this.props.segment2)
            makeSegment(this.svgRefs.segment3, rad2, rad3, max23, 0, this.props.segment3)
            makeSegment(this.svgRefs.segment4, rad2, rad3, max23, b, this.props.segment4)
        }
        else if (this.segFrom !== null && this.ended && this.props.overrun && this.duration > 0) {
            const max13 = largeArc(deg1, deg3)
            const max32 = largeArc(deg3, deg2)
            this.svgRefs.segment3.clear()
            this.svgRefs.segment4.clear()
            makeSegment(this.svgRefs.segment1, rad1, rad3, max13, 0, this.props.segment1)
            makeSegment(this.svgRefs.segment2, rad1, rad3, max13, b, this.props.segment2)
            makeSegment(this.svgRefs.segment5, rad3, rad2, max32, 0, this.props.segment5)
            makeSegment(this.svgRefs.segment6, rad3, rad2, max32, b, this.props.segment6)
        }
        else if (this.segFrom !== null) {
            for (let i = 1; i <= 6; i++)
                this.svgRefs[`segment${i}`].clear()
        }
    }
}

/*  the clock options side-bar  */
class AnalogClockOptions {
    constructor (clock) {
        this.clock  = clock
        this.opened = false

        /*  take over current URL parameters  */
        this.parse()

        /*  create DOM fragment with all fields  */
        this.render()

        /*  initialize property fields  */
        const isHex = (val) => /^#[0-9a-fA-F]{6}$/.test(val)
        const initFields = () => {
            $("[data-key]", this.el).each((_, el) => {
                const key = $(el).attr("data-key")
                const val = this.clock.props[key]
                if (el.type === "checkbox")
                    el.checked = !!val
                else
                    $(el).val(String(val))
                if (el.type === "range")
                    $(el).next(".hint").text(Number(val).toFixed(2))
                $(el).prev(".picker").val(isHex(val) ? val : "#000000")
                    .toggleClass("transparent", val === "transparent")
            })
        }
        initFields()

        /*  initialize timer fields  */
        if (this.params.duration !== undefined && this.params.duration !== true)
            $("input.duration", this.el).val(this.params.duration)
        if (this.params.until !== undefined && this.params.until !== true)
            $("input.until", this.el).val(moment(this.params.until).format("HH:mm"))
        $("input.fraction", this.el).prop("checked", this.params.fraction !== undefined)

        /*  react on property field changes  */
        $("[data-key]", this.el).on("input change", (ev) => {
            const el  = ev.currentTarget
            const key = $(el).attr("data-key")
            let val
            if (el.type === "checkbox")
                val = el.checked
            else if (el.type === "range") {
                val = parseFloat(el.value)
                $(el).next(".hint").text(val.toFixed(2))
            }
            else if (el.type === "text") {
                if (ev.type !== "change")
                    return
                val = el.value.trim()
                if (key === "size" && /^\d+$/.test(val))
                    val = parseInt(val)
                $(el).prev(".picker").val(isHex(val) ? val : "#000000")
                    .toggleClass("transparent", val === "transparent")
            }
            else
                val = el.value
            this.clock.configure({ [ key ]: val })
            this.param(key, val)
        })
        $(".picker", this.el).on("input", (ev) => {
            $(ev.currentTarget).next("[data-key]").val(ev.currentTarget.value).trigger("change")
        })

        /*  react on timer actions and URL copying  */
        this.bindActions()

        /*  react on resetting all fields to their defaults (and stopping the timer)  */
        $("button.reset", this.el).on("click", () => {
            const props = {}
            $("[data-key]", this.el).each((_, el) => {
                const key = $(el).attr("data-key")
                props[key] = AnalogClock.defaults[key] ?? false
                delete this.params[key]
            })
            this.clock.configure(props)
            initFields()
            $("input.duration, input.until", this.el).val("")
            $("input.fraction", this.el).prop("checked", false)
            delete this.params.fraction
            this.timer({ duration: 0 })
            this.buttons()
        })

        /*  react on grab handle clicking and dragging and on outside clicking  */
        this.draggable()

        /*  inject DOM fragment into DOM tree  */
        $("body").append(this.el)
        this.url()
    }
    parse () {
        /*  take over current URL parameters (except the embedding flag and its legacy inverse,
            and with the legacy flags auto-stop and silent mapped onto auto-hide and voice)  */
        this.params = {}
        for (let [ key, val ] of AnalogClock.params()) {
            val = (val === "" ? true : val)
            if (key === "embed" || key === "options")
                continue
            else if (key === "autostop")
                key = "autohide"
            else if (key === "silent") {
                key = "voice"
                val = !(val === true || val === "true")
            }
            this.params[key] = val
        }
    }
    render () {
        /*  define the property fields  */
        const fields = [
            { group: "Appearance", key: "size",        type: "text",  label: "Size" },
            { group: "Appearance", key: "opacity",     type: "range", label: "Opacity" },
            { group: "Appearance", key: "center",      type: "flag",  label: "Center" },
            { group: "Appearance", key: "moving",      type: "flag",  label: "Fly In" },
            { group: "Appearance", key: "embed",       type: "flag",  label: "Embed" },
            { group: "Theme",      key: "background0", type: "color", label: "Canvas" },
            { group: "Theme",      key: "background2", type: "color", label: "Plate Body" },
            { group: "Theme",      key: "background1", type: "color", label: "Plate Border" },
            { group: "Theme",      key: "ticks",       type: "color", label: "Clock Face Ticks" },
            { group: "Theme",      key: "digits",      type: "color", label: "Clock Face Digits" },
            { group: "Theme",      key: "pointer1",    type: "color", label: "Pointer Hour" },
            { group: "Theme",      key: "pointer2",    type: "color", label: "Pointer Minute" },
            { group: "Theme",      key: "pointer3",    type: "color", label: "Pointer Second" },
            { group: "Theme",      key: "segment3",    type: "color", label: "Segment Todo Outer" },
            { group: "Theme",      key: "segment4",    type: "color", label: "Segment Todo Inner" },
            { group: "Theme",      key: "segment1",    type: "color", label: "Segment Done Outer" },
            { group: "Theme",      key: "segment2",    type: "color", label: "Segment Done Inner" },
            { group: "Theme",      key: "segment5",    type: "color", label: "Segment Overrun Outer" },
            { group: "Theme",      key: "segment6",    type: "color", label: "Segment Overrun Inner" },
            { group: "Theme",      key: "background3", type: "color", label: "Plate Soft Attention" },
            { group: "Theme",      key: "background4", type: "color", label: "Plate Hard Attention" },
            { group: "Hints",      key: "lang",        type: "lang",  label: "Voice Language" },
            { group: "Hints",      key: "volume",      type: "range", label: "Voice Volume" },
            { group: "Hints",      key: "voice",       type: "flag",  label: "Voice Enable" },
            { group: "Hints",      key: "overrun",     type: "flag",  label: "Segment Overrun Enable" }
        ]

        /*  create DOM fragment  */
        this.el = $(`
            <div class="analogclock-options">
                <div class="content" inert>
                    <div class="header"><a href="https://github.com/rse/analogclock" target="_blank" rel="noopener noreferrer">AnalogClock</a></div>
                    <div class="group" data-group="Timer">
                        <div class="title">Timer</div>
                        <div class="fields">
                            <div class="row">
                                <span class="label">Duration</span>
                                <span class="input">
                                    <input type="number" class="duration" min="1" max="60" step="1" placeholder="minutes"/>
                                    <button class="start-duration">Start</button>
                                    <button class="stop stop-duration">Stop</button>
                                </span>
                            </div>
                            <div class="row">
                                <span class="label">Until</span>
                                <span class="input">
                                    <input type="time" class="until"/>
                                    <button class="start-until">Start</button>
                                    <button class="stop stop-until">Stop</button>
                                </span>
                            </div>
                            <label class="row">
                                <span class="label">Fraction Rounding</span>
                                <span class="input"><input type="checkbox" class="fraction"/></span>
                            </label>
                            <label class="row">
                                <span class="label">Auto Hide at End</span>
                                <span class="input"><input type="checkbox" data-key="autohide"/></span>
                            </label>
                        </div>
                    </div>
                </div>
                <div class="handle" title="pull down or push up the options"><div class="grip"></div></div>
            </div>
        `)
        const content = $(".content", this.el)
        for (const field of fields) {
            let group = $(`.group[data-group="${field.group}"] .fields`, content)
            if (group.length === 0) {
                const el = $(`<div class="group"><div class="title"></div><div class="fields"></div></div>`)
                el.attr("data-group", field.group)
                $(".title", el).text(field.group)
                content.append(el)
                group = $(".fields", el)
            }
            let input
            if (field.type === "text")
                input = `<input type="text" data-key="${field.key}"/>`
            else if (field.type === "range")
                input = `<input type="range" min="0" max="1" step="0.05" data-key="${field.key}"/><span class="hint"></span>`
            else if (field.type === "color")
                input = `<input type="color" class="picker"/><input type="text" data-key="${field.key}"/>`
            else if (field.type === "lang")
                input = `<select data-key="${field.key}"><option value="en">English</option><option value="de">German</option></select>`
            else if (field.type === "flag")
                input = `<input type="checkbox" data-key="${field.key}"/>`
            const row = $(`<label class="row"><span class="label"></span><span class="input">${input}</span></label>`)
            $(".label", row).text(field.label)
            group.append(row)
        }
        content.append(`
            <div class="group">
                <div class="title">URL</div>
                <div class="fields">
                    <div class="row url">
                        <textarea class="url" rows="3" readonly></textarea>
                        <span class="buttons">
                            <button class="copy">Copy</button>
                            <button class="reset">Reset</button>
                        </span>
                    </div>
                </div>
            </div>
            <div class="footer">
                <a href="https://github.com/rse/analogclock" target="_blank" rel="noopener noreferrer">AnalogClock</a> 2.0.0<br/>
                Copyright &copy; 2021-2026 Dr. Ralf S. Engelschall<br/>
                Licensed under MIT license
            </div>
        `)
    }
    bindActions () {
        /*  react on timer actions  */
        $("button.start-duration", this.el).on("click", () => {
            const duration = parseInt($("input.duration", this.el).val())
            if (isNaN(duration) || duration <= 0)
                return
            this.timer({ duration })
        })
        $("button.start-until", this.el).on("click", () => {
            const time = $("input.until", this.el).val()
            if (time === "")
                return
            const until = moment(time, "HH:mm")
            if (until.isBefore(moment()))
                until.add(1, "days")
            this.timer({ until: until.format("YYYY-MM-DDTHH:mm:ss") })
        })
        $("button.stop", this.el).on("click", () => {
            this.timer({ duration: 0 })
        })
        $("input.fraction", this.el).on("change", (ev) => {
            this.param("fraction", ev.currentTarget.checked)
        })

        /*  keep timer buttons in sync with timer inputs and timer state  */
        $("input.duration, input.until", this.el).on("input change", () => {
            this.buttons()
        })
        this.clock.ontimer = () => {
            this.buttons()
        }
        this.buttons()

        /*  react on URL copying  */
        $("button.copy", this.el).on("click", () => {
            const textarea = $("textarea.url", this.el)
            navigator.clipboard.writeText(textarea.val()).catch(() => {
                /*  fallback to selecting the URL for manual copying  */
                textarea.get(0).select()
            })
        })
    }
    draggable () {
        /*  react on grab handle clicking and dragging  */
        const drawer = this.el.get(0)
        const handle = $(".handle", this.el).get(0)
        let drag = null
        handle.addEventListener("pointerdown", (ev) => {
            handle.setPointerCapture(ev.pointerId)
            const height = drawer.offsetHeight
            const base   = this.opened ? 0 : -height
            drag = { y: ev.clientY, base, offset: base, height, moved: false }
            this.el.addClass("dragging")
        })
        handle.addEventListener("pointermove", (ev) => {
            if (drag === null)
                return
            const dy = ev.clientY - drag.y
            if (Math.abs(dy) > 3)
                drag.moved = true
            drag.offset = Math.min(0, Math.max(-drag.height, drag.base + dy))
            drawer.style.transform = `translate(-50%, ${drag.offset}px)`
        })
        const dragEnd = () => {
            if (drag === null)
                return
            this.el.removeClass("dragging")
            drawer.style.transform = ""
            const dy = drag.offset - drag.base
            if (!drag.moved)
                this.toggle(!this.opened)
            else
                this.toggle(this.opened ? dy > -drag.height / 4 : dy > drag.height / 4)
            drag = null
        }
        handle.addEventListener("pointerup",     dragEnd)
        handle.addEventListener("pointercancel", dragEnd)

        /*  react on clicking outside of the side-bar  */
        document.addEventListener("pointerdown", (ev) => {
            if (this.opened && !drawer.contains(ev.target))
                this.toggle(false)
        })
    }
    toggle (opened) {
        /*  open or close the side-bar (and make its content interactive)  */
        this.opened = opened
        this.el.toggleClass("opened", opened)
        $(".content", this.el).prop("inert", !opened)
    }
    buttons () {
        /*  enable start buttons on input only and stop buttons on correspondingly started timer only  */
        const duration = parseInt($("input.duration", this.el).val())
        $("button.start-duration", this.el).prop("disabled", isNaN(duration) || duration <= 0)
        $("button.start-until",    this.el).prop("disabled", $("input.until", this.el).val() === "")
        $("button.stop-duration",  this.el).prop("disabled", this.clock.mode !== "duration")
        $("button.stop-until",     this.el).prop("disabled", this.clock.mode !== "until")
    }
    timer (options) {
        /*  start or terminate timer  */
        const fraction = $("input.fraction", this.el).prop("checked")
        this.clock.timer({ ...options, ...(fraction ? { fraction: true } : {}) })

        /*  reflect timer in URL  */
        delete this.params.duration
        delete this.params.until
        if (options.duration > 0)
            this.params.duration = options.duration
        else if (options.until !== undefined)
            this.params.until = options.until
        this.url()
    }
    param (key, val) {
        /*  reflect property in URL (if not default)  */
        const def = AnalogClock.defaults[key] ?? false
        if (String(val) === String(def))
            delete this.params[key]
        else
            this.params[key] = val
        this.url()
    }
    url () {
        /*  update URL of page (never embedded) and of clock (optionally embedded)  */
        const query = (withEmbed) => Object.keys(this.params)
            .filter((key) => withEmbed || key !== "embed")
            .map((key) => this.params[key] === true ? key : `${key}=${encodeURIComponent(this.params[key])}`)
            .join("&")
        const url = new URL(document.location)
        url.search = ""
        url.hash   = query(false)
        history.replaceState(null, "", url.toString())
        url.hash   = query(true)
        $("textarea.url", this.el).val(url.toString())
    }
}

