# CDA Layering PoC

A proof-of-concept tool for enforcing architecture layering rules in TypeScript codebases.

## Overview

This tool analyzes TypeScript source code to detect layering violations based on configured architectural boundaries.

## Performance

**Baseline:** Sample dataset (45 files, 3 layers) processes in ~350ms (average of multiple runs).

**Target:** <500ms for codebases with <50 files (cold run).

**Regression threshold:** PRs showing >25% performance degradation require justification.

---

_More documentation to be added as the project develops._
