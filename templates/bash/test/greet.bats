@test "names with spaces" {
  run bash "$BATS_TEST_DIRNAME/../bin/greet.sh" "Ada Lovelace"
  [ "$status" -eq 0 ]
  [ "$output" = "Hello, Ada Lovelace!" ]
}
