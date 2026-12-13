#ifndef TREE_SITTER_DYNO_H_
#define TREE_SITTER_DYNO_H_

typedef struct TSLanguage TSLanguage;

#ifdef __cplusplus
extern "C" {
#endif

const TSLanguage *tree_sitter_dyno(void);

#ifdef __cplusplus
}
#endif

#endif // TREE_SITTER_DYNO_H_
