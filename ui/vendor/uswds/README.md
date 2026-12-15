USWDS 3.14.0 at 5775d507a62a81bfa28015746bcdce17bd083f8a.
See LICENSE.md for ownership and OFL.txt for the SIL Open Font License.
Source Sans Pro regular and bold and Merriweather bold are unmodified.
With that checkout at ../uswds and an external sass 1.109.0 on NODE_PATH,
run node scripts/build-uswds.cjs. The build selects components in
ui/uswds.scss, retains three local fonts and uses the native select arrow.
No USWDS JavaScript, banner, identity assets or CDN are required.
