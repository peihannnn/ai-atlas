<script module>
  // One simple line drawing per category, on a 24 x 24 grid.
  const ICONS = {
    'Model labs': 'M5 6l7 6-7 6M12 12h7M5 6v12M12 12l7-6M12 12l7 6',
    'Big tech': 'M5 21V5l8-2v18M13 9h6v12M3 21h18M8 8h2M8 12h2M8 16h2M16 13h0M16 17h0',
    'Chips & hardware': 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
    'Cloud & data': 'M7 18a4 4 0 0 1 0-8 5.500 5.500 0 0 1 10.500 1.500A3.300 3.300 0 0 1 17 18z',
    Applications: 'M3 5h18v14H3zM3 9h18M6 7h0M9 7h0M8 13h8M8 16h5',
    'Robotics & vehicles': 'M5 9h14v10H5zM12 9V4M9 13v2M15 13v2M2 12v4M22 12v4M11 4h2',
    Investors: 'M4 7c0-4 16-4 16 0s-16 4-16 0v10c0 4 16 4 16 0V7M4 12c0 4 16 4 16 0',
    'Other AI': 'M12 3l8 4.500v9L12 21l-8-4.500v-9z',
  }
</script>
<script>
  import { GROUPS } from './lib/atlas.js'
  let { company, size = 40 } = $props()
</script>

<span class="tile" style="background:{GROUPS[company.group]};width:{size}px;height:{size}px;border-radius:{size * 0.22}px"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[company.group]} /></svg></span>
