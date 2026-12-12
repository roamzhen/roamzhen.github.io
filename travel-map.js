export function visitedPlaces(trips) {
  const places = new Map();
  for (const trip of trips.filter((entry) => entry.status === "已到访")) {
    for (const event of trip.events ?? []) {
      const key = JSON.stringify([event.place, event.latitude, event.longitude]);
      if (!places.has(key)) {
        places.set(key, { name: event.place, latitude: event.latitude, longitude: event.longitude, visits: [] });
      }
      places.get(key).visits.push({ event, trip });
    }
  }
  return [...places.values()].sort((a, b) => a.name.localeCompare(b.name, "zh-Hans"));
}

export function placePin(place, selectPlace) {
  const pin = document.createElement("button");
  pin.type = "button";
  pin.className = "trip-pin";
  pin.title = place.name;
  pin.setAttribute("aria-label", place.name + "，" + place.visits.length + " 条到访事件");
  const label = document.createElement("span");
  label.className = "trip-pin-label";
  label.textContent = place.name;
  pin.append(label);
  pin.addEventListener("click", () => selectPlace(place));
  return pin;
}

export function travelMap(places, selectPlace) {
  const fallback = flatMap(places, selectPlace);
  const node = document.createElement("div");
  node.className = "trip-map-host";
  let selection = null;
  let globe;
  let disposed = false;
  node.append(fallback.node);

  function restore() {
    globe?.dispose();
    globe = undefined;
    if (!disposed) {
      node.replaceChildren(fallback.node);
      fallback.select(selection);
    }
  }

  import("./travel-globe.js")
    .then(({ createGlobe }) => disposed ? null : createGlobe(places, selectPlace, restore))
    .then((view) => {
      if (!view) return;
      if (disposed) { view.dispose(); return; }
      globe = view;
      node.replaceChildren(view.node);
      view.select(selection);
    })
    .catch(restore);

  return {
    node,
    select(place) {
      selection = place;
      (globe ?? fallback).select(place);
    },
    dispose() {
      disposed = true;
      globe?.dispose();
    },
  };
}

function flatMap(places, selectPlace) {
  const map = document.createElement("div");
  map.className = "trip-atlas";
  map.setAttribute("role", "group");
  map.setAttribute("aria-label", "已到访地点地图");
  const world = document.createElement("div");
  world.className = "trip-atlas-world";
  const land = new Image();
  land.src = "./assets/travel-atlas.svg";
  land.alt = "";
  world.append(land);
  const clusters = document.createElement("div");
  world.append(clusters);
  const coordinates = (place) => [(place.longitude + 180) / 360, (90 - place.latitude) / 180];
  let selected = null;
  let zoom = 1;
  let center = [.5, .5];

  const pins = places.map((place) => {
    const [x, y] = coordinates(place);
    const pin = placePin(place, selectPlace);
    pin.style.left = x * 100 + "%";
    pin.style.top = y * 100 + "%";
    world.append(pin);
    return pin;
  });
  const controls = document.createElement("div");
  controls.className = "trip-map-controls";
  function control(text, name, action) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.setAttribute("aria-label", name);
    button.addEventListener("click", action);
    controls.append(button);
    return button;
  }
  function draw() {
    // Leave a small inset at the poles and the antimeridian so edge pins remain usable.
    const offset = (value) => Math.min(.03, Math.max(1 - zoom - .03, .5 - value * zoom));
    world.style.width = world.style.height = zoom * 100 + "%";
    const left = offset(center[0]);
    const top = offset(center[1]);
    world.style.left = left * 100 + "%";
    world.style.top = top * 100 + "%";
    const buckets = [];
    clusters.replaceChildren();
    pins.forEach((pin, i) => {
      const [x, y] = coordinates(places[i]);
      const [screenX, screenY] = [x * zoom + left, y * zoom + top];
      const shown = screenX >= 0 && screenX <= 1 && screenY >= 0 && screenY <= 1;
      pin.hidden = !shown;
      pin.setAttribute("aria-pressed", String(places[i] === selected));
      if (!shown || places[i] === selected || zoom >= 32) return;
      const bucket = buckets.find((group) => Math.hypot(
        (group.x - x) * zoom * (map.clientWidth || 520),
        (group.y - y) * zoom * (map.clientHeight || 315),
      ) < 33);
      if (bucket) bucket.pins.push(pin);
      else buckets.push({ x, y, pins: [pin] });
    });
    for (const group of buckets.filter(({ pins }) => pins.length > 1)) {
      group.pins.forEach((pin) => { pin.hidden = true; });
      const button = document.createElement("button");
      button.type = "button";
      button.className = "trip-pin trip-cluster";
      button.textContent = group.pins.length;
      button.setAttribute("aria-label", "放大查看这 " + group.pins.length + " 个地点");
      button.style.left = group.x * 100 + "%";
      button.style.top = group.y * 100 + "%";
      button.addEventListener("click", () => {
        center = [group.x, group.y];
        zoom *= 2;
        draw();
        (clusters.querySelector("button") ?? world.querySelector(".trip-pin:not([hidden])"))?.focus({ preventScroll: true });
      });
      clusters.append(button);
    }
    more.disabled = zoom === 32;
    less.disabled = zoom === 1;
  }
  const more = control("+", "放大地图", () => { zoom *= 2; draw(); });
  const less = control("−", "缩小地图", () => { zoom /= 2; draw(); });
  control("全图", "返回世界全图", () => { zoom = 1; center = [.5, .5]; draw(); });
  const key = document.createElement("span");
  key.className = "trip-map-key";
  key.textContent = places.length ? places.length + " 处已到访" : "暂无已标注的到访地";
  map.append(world, controls, key);
  draw();
  requestAnimationFrame(draw);
  return {
    node: map,
    select(place) {
      selected = place;
      center = place ? coordinates(place) : [.5, .5];
      if (!place) zoom = 1;
      draw();
    },
  };
}
