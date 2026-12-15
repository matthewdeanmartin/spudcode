# Provenance

SpudCode is derived from Doorman11991's SmallCode (MIT). See
[the complete upstream notice](LICENSE.smallcode) and [SpudCode's
license](LICENSE). Retain both in redistributions.

The fork imports selected files from local SmallCode revision
51d0cf25697dd5b7de60aaab9da652347b581ccb, based on upstream 624970c.
Reports inherited in bench/results describe that project and refer to
its commits and tags. They are evidence, not SpudCode runs. Reproduce
old tagged runs in that checkout. Never execute archived submissions
on the host. Reports named spud-s* are new fork runs. Keep SmallCode JSON and environment conventions for replay.

The import excludes build archives, release workflows, installers, local
configuration, dormant .ms sources and compiled-folder TS duplicates.
JavaScript helpers checked into src/compiled are retained as source for
this fork. No MarrowScript compiler is required.
