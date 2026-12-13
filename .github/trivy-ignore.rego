package trivy

default ignore = false

ignore {
    input.Type == "vulnerability"
    input.Severity == "HIGH"
    object.get(input, "FixedVersion", "") == ""
}
