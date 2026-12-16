@test "entry point starts" {
  run bash "$BATS_TEST_DIRNAME/../bin/main.sh"
  [ "$status" -eq 0 ]
}
